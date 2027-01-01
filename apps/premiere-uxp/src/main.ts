import type { AudioInput, SpeechLanguage, Transcript } from "@s2s-persian/core";
import { transcribeTinyAsr } from "./tinyasr.js";

declare const require: (id: string) => any;

type PremiereTrack = {
  name?: string;
  isMuted: () => Promise<boolean>;
  setMute: (muted: boolean) => Promise<boolean>;
};
type PremiereSequence = {
  name: string;
  getSelection: () => Promise<{ getTrackItems: () => Promise<unknown[]> }>;
  createSubsequence: (ignoreTrackTargeting: boolean) => Promise<PremiereSequence>;
  getAudioTrackCount: () => Promise<number>;
  getAudioTrack: (index: number) => Promise<PremiereTrack>;
};
type UxpFs = {
  lstat: (path: string) => Promise<{ size: number }>;
  readFile: (path: string) => Promise<ArrayBuffer | Uint8Array>;
  writeFile: (path: string, data: string | ArrayBuffer | Uint8Array) => Promise<number>;
  unlink: (path: string) => Promise<number>;
};

const ppro = require("premierepro");
const uxp = require("uxp");
const fs = require("fs") as UxpFs;

const sourceSelect = document.querySelector<HTMLSelectElement>("#source-mode");
const trackSelect = document.querySelector<HTMLSelectElement>("#audio-track");
const trackField = document.querySelector<HTMLElement>("#audio-track-field");
const refreshButton = document.querySelector<HTMLButtonElement>("#refresh-context");
const transcribeButton = document.querySelector<HTMLButtonElement>("#transcribe");
const languageSelect = document.querySelector<HTMLSelectElement>("#language");
const contextLabel = document.querySelector<HTMLElement>("#premiere-context");
const selectionLabel = document.querySelector<HTMLElement>("#selection-info");
const statusLabel = document.querySelector<HTMLElement>("#status");
const transcriptOutput = document.querySelector<HTMLTextAreaElement>("#transcript");

let running = false;
let activeProject: any = null;
let activeSequence: PremiereSequence | null = null;

function setStatus(message: string): void {
  if (statusLabel) statusLabel.textContent = message;
}
function setBusy(busy: boolean): void {
  running = busy;
  if (refreshButton) refreshButton.disabled = busy;
  if (transcribeButton) transcribeButton.disabled = busy || !activeSequence;
  if (sourceSelect) sourceSelect.disabled = busy;
  if (trackSelect) trackSelect.disabled = busy || sourceSelect?.value !== "track";
  if (languageSelect) languageSelect.disabled = busy;
}
function nativeJoin(base: string, ...parts: string[]): string {
  const separator = base.includes("\\\\") ? "\\\\" : "/";
  return [base.replace(/[\\/]+$/, ""), ...parts.map((part) => part.replace(/^[\\/]+|[\\/]+$/g, ""))].join(separator);
}
function parentPath(path: string): string {
  const index = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\\\"));
  return index > 0 ? path.slice(0, index) : path;
}
async function exists(path: string): Promise<boolean> {
  try { return (await fs.lstat(path)).size >= 0; } catch { return false; }
}
async function removeFile(path: string): Promise<void> {
  try { await fs.unlink(path); } catch { /* Temporary files may already be removed by UXP. */ }
}

async function findWavPreset(): Promise<string> {
  const relative = ["MediaIO", "systempresets", "3F3F3F3F_57415645", "Waveform Audio 48kHz 16-bit.epr"];
  const candidates: string[] = [];
  const applicationPath = String(uxp.host?.applicationPath ?? "");
  if (applicationPath) {
    const root = applicationPath.endsWith(".app")
      ? nativeJoin(applicationPath, "Contents")
      : parentPath(applicationPath);
    candidates.push(nativeJoin(root, ...relative));
  }

  const major = Number.parseInt(String(uxp.host?.version ?? "26").split(".")[0] ?? "26", 10);
  const year = 2000 + (Number.isFinite(major) ? major : 26);
  candidates.push(
    nativeJoin("C:\\\\Program Files\\\\Adobe", `Adobe Premiere Pro ${year}`, ...relative),
    nativeJoin("C:\\\\Program Files\\\\Adobe", "Adobe Premiere Pro (Beta)", ...relative),
    nativeJoin("/Applications", `Adobe Premiere Pro ${year}`, `Adobe Premiere Pro ${year}.app`, "Contents", ...relative),
    nativeJoin("/Applications", "Adobe Premiere Pro (Beta)", "Adobe Premiere Pro (Beta).app", "Contents", ...relative)
  );

  for (const candidate of candidates) {
    if (await exists(candidate)) return candidate;
  }
  throw new Error("Premiere's built-in WAV export preset was not found. Check that the default MediaIO presets are installed.");
}

async function createAnalysisPreset(folderPath: string): Promise<string> {
  const sourcePath = await findWavPreset();
  const source = await fs.readFile(sourcePath);
  let xml = typeof source === "string" ? source : new TextDecoder().decode(source);
  const setParam = (identifier: string, value: string) => {
    const pattern = new RegExp(`(<ParamIdentifier>${identifier}</ParamIdentifier>[\\s\\S]*?<ParamValue>)[^<]*(</ParamValue>)`);
    if (!pattern.test(xml)) throw new Error(`The installed WAV preset is missing ${identifier}.`);
    xml = xml.replace(pattern, `$1${value}$2`);
  };
  const setTag = (tag: string, value: string) => {
    const pattern = new RegExp(`<${tag}>[^<]*</${tag}>`);
    if (!pattern.test(xml)) throw new Error(`The installed WAV preset is missing ${tag}.`);
    xml = xml.replace(pattern, `<${tag}>${value}</${tag}>`);
  };

  // A compact 16 kHz mono intermediate keeps memory use low and matches TinyASR's input rate.
  setParam("ADBEAudioRatePerSecond", "16000");
  setParam("ADBEAudioNumChannels", "1");
  setTag("PresetID", "7332732d-7065-7273-6961-6e2d77617631");
  setTag("PresetName", "S2S Persian analysis WAV 16 kHz mono");
  setTag("FolderDisplayPath", "S2S Persian");
  const outputPath = nativeJoin(folderPath, `s2s-analysis-${Date.now()}.epr`);
  await fs.writeFile(outputPath, xml);
  return outputPath;
}

async function waitForStableFile(path: string, timeoutMs = 90000): Promise<void> {
  const started = Date.now();
  let previousSize = -1;
  let stableSamples = 0;
  while (Date.now() - started < timeoutMs) {
    try {
      const size = (await fs.lstat(path)).size;
      if (size > 44 && size === previousSize) {
        stableSamples += 1;
        if (stableSamples >= 6) return;
      } else {
        previousSize = size;
        stableSamples = 0;
      }
    } catch {
      previousSize = -1;
      stableSamples = 0;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error("Premiere did not finish exporting the temporary WAV audio within 90 seconds.");
}

async function exportSequenceAudio(sequence: PremiereSequence): Promise<Uint8Array> {
  const folder = await uxp.storage.localFileSystem.getTemporaryFolder();
  const folderPath = folder.nativePath as string;
  if (!folderPath) throw new Error("UXP temporary storage is unavailable.");
  const outputPath = nativeJoin(folderPath, `s2s-audio-${Date.now()}.wav`);
  let presetPath = "";
  try {
    setStatus("Preparing Premiere's WAV export…");
    presetPath = await createAnalysisPreset(folderPath);
    setStatus("Rendering audio from Premiere…");
    const encoder = ppro.EncoderManager.getManager();
    const accepted = await encoder.exportSequence(
      sequence,
      ppro.Constants.ExportType.IMMEDIATELY,
      outputPath,
      presetPath,
      true
    );
    if (!accepted) throw new Error("Premiere rejected the audio export. Make sure the sequence is available and Media Encoder components are installed.");
    setStatus("Waiting for Premiere to finish rendering audio…");
    await waitForStableFile(outputPath);
    const data = await fs.readFile(outputPath);
    return data instanceof Uint8Array ? data : new Uint8Array(data);
  } finally {
    await removeFile(outputPath);
    if (presetPath) await removeFile(presetPath);
  }
}

async function refreshContext(): Promise<void> {
  if (running) return;
  try {
    activeProject = await ppro.Project.getActiveProject();
    if (!activeProject) throw new Error("Open a Premiere project first.");
    activeSequence = await activeProject.getActiveSequence() as PremiereSequence | null;
    if (!activeSequence) throw new Error("Open or activate a sequence in Premiere.");
    if (contextLabel) contextLabel.textContent = `Active sequence: ${activeSequence.name}`;

    const selection = await activeSequence.getSelection();
    const selectedItems = await selection.getTrackItems();
    if (selectionLabel) {
      selectionLabel.textContent = selectedItems.length
        ? `${selectedItems.length} timeline clip(s) selected.`
        : "No timeline clips selected. Choose Active sequence or select clips in the timeline.";
    }

    const previousTrack = trackSelect?.value ?? "0";
    if (trackSelect) {
      trackSelect.innerHTML = "";
      const count = await activeSequence.getAudioTrackCount();
      for (let index = 0; index < count; index += 1) {
        const track = await activeSequence.getAudioTrack(index);
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = track.name || `Audio ${index + 1}`;
        trackSelect.appendChild(option);
      }
      if (Number(previousTrack) < count) trackSelect.value = previousTrack;
    }
    if (transcribeButton) transcribeButton.disabled = false;
    setStatus("Premiere is connected · TinyASR is ready.");
  } catch (error) {
    activeProject = null;
    activeSequence = null;
    if (contextLabel) contextLabel.textContent = "No active Premiere sequence.";
    if (selectionLabel) selectionLabel.textContent = "Open a project and activate a sequence.";
    if (transcribeButton) transcribeButton.disabled = true;
    setStatus(error instanceof Error ? error.message : String(error));
  }
  updateSourceControls();
}

function updateSourceControls(): void {
  const mode = sourceSelect?.value ?? "selection";
  if (trackField) trackField.hidden = mode !== "track";
  if (trackSelect) trackSelect.disabled = running || mode !== "track";
  if (transcribeButton) transcribeButton.disabled = running || !activeSequence;
}

async function getAudioForSource(): Promise<Uint8Array> {
  if (!activeProject || !activeSequence) throw new Error("Refresh Premiere selection and activate a sequence first.");
  const mode = sourceSelect?.value ?? "selection";

  if (mode === "selection") {
    const selection = await activeSequence.getSelection();
    const selectedItems = await selection.getTrackItems();
    if (!selectedItems.length) throw new Error("Select one or more audio or video clips in the active timeline first.");
    setStatus(`Creating a temporary sequence from ${selectedItems.length} selected clip(s)…`);
    let temporarySequence: PremiereSequence | null = null;
    try {
      temporarySequence = await activeSequence.createSubsequence(true);
      if (!temporarySequence) throw new Error("Premiere could not create a temporary sequence from the selected clips.");
      const bytes = await exportSequenceAudio(temporarySequence);
      return bytes;
    } finally {
      if (temporarySequence) {
        try { await activeProject.deleteSequence(temporarySequence); }
        catch { setStatus("Audio exported, but Premiere could not remove the temporary sequence. You can delete it from the Project panel."); }
      }
    }
  }

  if (mode === "track") {
    const selectedTrackIndex = Number.parseInt(trackSelect?.value ?? "0", 10);
    const count = await activeSequence.getAudioTrackCount();
    if (!Number.isInteger(selectedTrackIndex) || selectedTrackIndex < 0 || selectedTrackIndex >= count) {
      throw new Error("Choose a valid audio track.");
    }
    const tracks: PremiereTrack[] = [];
    const originalMuteStates: boolean[] = [];
    for (let index = 0; index < count; index += 1) {
      const track = await activeSequence.getAudioTrack(index);
      tracks.push(track);
      originalMuteStates.push(await track.isMuted());
    }
    try {
      setStatus(`Isolating audio track ${selectedTrackIndex + 1}…`);
      for (let index = 0; index < tracks.length; index += 1) {
        await tracks[index]?.setMute(index !== selectedTrackIndex);
      }
      return await exportSequenceAudio(activeSequence);
    } finally {
      for (let index = 0; index < tracks.length; index += 1) {
        try { await tracks[index]?.setMute(originalMuteStates[index] ?? false); } catch { /* Continue restoring the remaining tracks. */ }
      }
    }
  }

  return exportSequenceAudio(activeSequence);
}

async function transcribe(): Promise<void> {
  if (running) return;
  // Re-read the active sequence before locking the controls; the panel may have remained open while the edit changed.
  await refreshContext();
  setBusy(true);
  if (transcriptOutput) transcriptOutput.value = "";
  try {
    if (!activeSequence) throw new Error("No active Premiere sequence.");
    const wavBytes = await getAudioForSource();
    const input: AudioInput = { data: wavBytes, mimeType: "audio/wav", fileName: "premiere-audio.wav" };
    const language = (languageSelect?.value ?? "auto") as SpeechLanguage;
    const result: Transcript = await transcribeTinyAsr(input, language, setStatus);
    if (transcriptOutput) {
      transcriptOutput.value = result.segments.map((segment) =>
        `[${(segment.startMs / 1000).toFixed(2)} – ${(segment.endMs / 1000).toFixed(2)}] ${segment.text}`
      ).join("\\n");
    }
    setStatus(`Transcription complete · ${result.segments.length} segments · ${result.language.toUpperCase()}`);
  } catch (error) {
    setStatus("Transcription failed: " + (error instanceof Error ? error.message : String(error)));
  } finally {
    setBusy(false);
    updateSourceControls();
  }
}

sourceSelect?.addEventListener("change", updateSourceControls);
refreshButton?.addEventListener("click", () => { void refreshContext(); });
transcribeButton?.addEventListener("click", () => { void transcribe(); });
void refreshContext();
