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
