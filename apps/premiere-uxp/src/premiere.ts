import type { AudioInput } from "@s2s-persian/core";

declare const require: (id: string) => any;

type UxpFile = {
  name: string;
  nativePath?: string;
  read: (options?: { format?: unknown }) => Promise<ArrayBuffer | Uint8Array>;
  delete: () => Promise<void>;
};

function asArrayBuffer(data: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (data instanceof ArrayBuffer) return data;
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}

/**
 * Renders the active Premiere sequence to a temporary WAV using a user-selected
 * audio-only .epr preset, then returns the rendered bytes for local ASR.
 */
export async function exportActiveSequenceAudio(
  onProgress: (message: string) => void
): Promise<AudioInput> {
  const premiere = require("premierepro");
  const project = await premiere.Project.getActiveProject();
  if (!project) throw new Error("Open a Premiere project before transcribing its timeline.");

  const sequence = await project.getActiveSequence();
  if (!sequence) throw new Error("No active sequence was found.");

  const { localFileSystem, formats } = require("uxp").storage;
  const preset = await localFileSystem.getFileForOpening({ types: ["epr"] }) as UxpFile | null;
  if (!preset) throw new Error("Select an audio-only WAV export preset (.epr) to continue.");
  if (!preset.nativePath) throw new Error("Premiere could not resolve the selected export preset path.");

  const temporaryFolder = await localFileSystem.getTemporaryFolder();
  const temporaryWav = await temporaryFolder.createFile("s2s-active-sequence.wav", { overwrite: true });
  if (!temporaryWav.nativePath) throw new Error("Could not create a temporary WAV output path.");

  try {
    onProgress("Rendering the active Premiere sequence to a temporary WAV…");
    const encoder = premiere.EncoderManager.getManager();
    const exportType = premiere.Constants.ExportType.IMMEDIATELY;
    const succeeded = await encoder.exportSequence(
      sequence,
      exportType,
      temporaryWav.nativePath,
      preset.nativePath,
      true
    );
    if (!succeeded) throw new Error("Premiere could not export the active sequence. Check the selected audio-only preset.");

    onProgress("Reading the rendered sequence audio…");
    const data = asArrayBuffer(await temporaryWav.read({ format: formats.binary }));
    if (data.byteLength < 44) throw new Error("The rendered sequence audio is empty or not a valid WAV file.");

    return {
      data: new Uint8Array(data),
      mimeType: "audio/wav",
      fileName: (sequence.name || "premiere-sequence") + ".wav"
    };
  } finally {
    try {
      await temporaryWav.delete();
    } catch {
      // Temporary-file cleanup must not hide the transcription result.
    }
  }
}


/**
 * Imports the edited SRT into the active Premiere project bin. Premiere can then
 * place the subtitle file on the sequence as a native caption item by dragging
 * it from the Project panel.
 */
export async function importSrtToProject(
  srt: string,
  onProgress: (message: string) => void
): Promise<void> {
  const premiere = require("premierepro");
  const project = await premiere.Project.getActiveProject();
  if (!project) throw new Error("Open a Premiere project before importing subtitles.");

  const { localFileSystem, formats } = require("uxp").storage;
  const temporaryFolder = await localFileSystem.getTemporaryFolder();
  const file = await temporaryFolder.createFile("s2s-persian-subtitles.srt", { overwrite: true });
  if (!file.nativePath) throw new Error("Premiere could not resolve the temporary SRT path.");

  try {
    await file.write(srt, { format: formats.utf8 });
    const insertionBin = await project.getInsertionBin();
    onProgress("Importing the UTF-8 SRT into the active Premiere project…");
    const imported = await project.importFiles([file.nativePath], false, insertionBin, false);
    if (!imported) throw new Error("Premiere could not import the SRT file.");
    await project.save();
  } finally {
    try { await file.delete(); } catch { /* The project has its own imported copy. */ }
  }
}

/**
 * Creates one editable MOGRT graphic per transcript segment. Premiere 27.0+
 * exposes MogrtText editing; earlier hosts can still use the SRT workflow.
 */
export async function insertTranscriptAsMogrt(
  templatePath: string,
  transcript: import("@s2s-persian/core").Transcript,
  onProgress: (message: string) => void
): Promise<number> {
  const premiere = require("premierepro");
  const uxp = require("uxp");
  const hostMajor = Number.parseInt(String(uxp.host?.version ?? "0").split(".")[0] ?? "0", 10);
  if (hostMajor < 27 || typeof premiere.MogrtText !== "function") {
    throw new Error("Automatic editable MOGRT text insertion requires Premiere Pro 27.0 or later. In Premiere 2026, import the SRT into the Project panel and use a MOGRT manually.");
  }

  const project = await premiere.Project.getActiveProject();
  if (!project) throw new Error("Open a Premiere project before inserting graphic text.");
  const sequence = await project.getActiveSequence();
  if (!sequence) throw new Error("No active sequence was found.");
  if (!transcript.segments.length) throw new Error("There are no transcript segments to insert.");
  if (transcript.segments.length > 200) {
    throw new Error("For safety, insert no more than 200 graphic text clips in one operation.");
  }

  const editor = premiere.SequenceEditor.getEditor(sequence);
  const videoTrackIndex = await sequence.getVideoTrackCount();
  const tickTime = (seconds: number) => premiere.TickTime.createWithSeconds(seconds);

  async function setTextOnMogrt(trackItem: any, text: string): Promise<void> {
    const chain = await trackItem.getComponentChain();
    const componentCount = chain.getComponentCount();
    let updated = false;

    for (let componentIndex = 0; componentIndex < componentCount && !updated; componentIndex += 1) {
      const component = chain.getComponentAtIndex(componentIndex);
      if (await component.getMatchName() !== "AE.ADBE Capsule") continue;
      const parameterCount = component.getParamCount();

      for (let parameterIndex = 0; parameterIndex < parameterCount; parameterIndex += 1) {
        const parameter = component.getParam(parameterIndex);
        const value = await parameter.getStartValue();
        if (!(value instanceof premiere.MogrtText)) continue;

        if (!value.setText(text)) throw new Error("Premiere rejected the text for a MOGRT parameter.");
        let success = false;
        project.lockedAccess(() => {
          const keyframe = parameter.createKeyframe(value);
          const action = parameter.createSetValueAction(keyframe, true);
          success = project.executeTransaction((compoundAction: any) => {
            compoundAction.addAction(action);
          }, "Set S2S Persian subtitle text");
        });
        if (!success) throw new Error("Premiere could not apply the MOGRT text change.");
        updated = true;
        break;
      }
    }

    if (!updated) throw new Error("The selected MOGRT has no editable Source Text parameter. Choose a text-editable MOGRT template.");
  }

  let insertedCount = 0;
  for (const [index, segment] of transcript.segments.entries()) {
    onProgress(`Creating editable graphic text ${index + 1}/${transcript.segments.length}…`);
    const result = await editor.insertMogrtFromPath(
      templatePath,
      tickTime(segment.startMs / 1000),
      videoTrackIndex,
      -1
    );
    const trackItem = Array.isArray(result)
      ? result.find((item: any) => typeof item?.getComponentChain === "function" && typeof item?.createSetEndAction === "function")
      : undefined;
    if (!trackItem) throw new Error(`Premiere did not return a video graphic for subtitle ${index + 1}.`);

    await setTextOnMogrt(trackItem, segment.text);
    const endAction = trackItem.createSetEndAction(tickTime(segment.endMs / 1000));
    let endUpdated = false;
    project.lockedAccess(() => {
      endUpdated = project.executeTransaction((compoundAction: any) => {
        compoundAction.addAction(endAction);
      }, "Set S2S Persian graphic duration");
    });
    if (!endUpdated) throw new Error(`Premiere could not set the duration for subtitle ${index + 1}.`);
    insertedCount += 1;
  }

  await project.save();
  return insertedCount;
}
