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
  lstat: (path: string) => Promise<{ size: number; isDirectory?: () => boolean; isFile?: () => boolean }>;
  readdir: (path: string) => Promise<string[]>;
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
const checkUpdatesButton = document.querySelector<HTMLButtonElement>("#check-updates");
const installUpdateButton = document.querySelector<HTMLButtonElement>("#install-update");
const updateStatus = document.querySelector<HTMLElement>("#update-status");
const APP_VERSION = "0.7.1";
const RELEASE_API = "https://api.github.com/repos/kasra-rostami-1994/s2s-persian/releases/latest";
type ReleaseAsset = { name: string; browser_download_url: string };
type LatestRelease = { tag_name: string; name?: string; body?: string; draft?: boolean; prerelease?: boolean; assets: ReleaseAsset[] };
let pendingUpdate: { version: string; ccx: ReleaseAsset; checksum: ReleaseAsset } | null = null;

let running = false;
let startingTranscription = false;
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
  const separator = base.includes("\\") ? "\\" : "/";
  return [base.replace(/[\\\\/]+$/, ""), ...parts.map((part) => part.replace(/^[\\\\/]+|[\\\\/]+$/g, ""))].join(separator);
}
function parentPath(path: string): string {
  const index = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return index > 0 ? path.slice(0, index) : path;
}
async function exists(path: string): Promise<boolean> {
  try { return (await fs.lstat(path)).size >= 0; } catch { return false; }
}
async function removeFile(path: string): Promise<void> {
  try { await fs.unlink(path); } catch { /* Temporary files may already be removed by UXP. */ }
}

async function findWavPreset(sequence: PremiereSequence): Promise<string> {
  const roots: string[] = [];
  const applicationPath = String(uxp.host?.applicationPath ?? "");
  if (applicationPath) {
    const appDirectory = /\\.exe$/i.test(applicationPath) ? parentPath(applicationPath) : applicationPath;
    roots.push(nativeJoin(appDirectory, "MediaIO", "systempresets"));
    roots.push(nativeJoin(appDirectory, "Contents", "MediaIO", "systempresets"));
    roots.push(nativeJoin(parentPath(appDirectory), "MediaIO", "systempresets"));
  }

  // Premiere installations can be side-by-side and may not use the default 2026 folder name.
  for (const adobeRoot of ["C:\\Program Files\\Adobe", "C:\\Program Files (x86)\\Adobe"]) {
    try {
      for (const directory of await fs.readdir(adobeRoot)) {
        if (/^Adobe (Premiere Pro|Media Encoder)/i.test(directory)) {
          roots.push(nativeJoin(adobeRoot, directory, "MediaIO", "systempresets"));
          roots.push(nativeJoin(adobeRoot, directory, "Adobe Media Encoder.app", "Contents", "MediaIO", "systempresets"));
        }
      }
    } catch { /* This root does not exist on this OS or is not accessible. */ }
  }

  const macApplications = "/Applications";
  try {
    for (const directory of await fs.readdir(macApplications)) {
      if (/^Adobe (Premiere Pro|Media Encoder)/i.test(directory)) {
        roots.push(nativeJoin(macApplications, directory, `${directory}.app`, "Contents", "MediaIO", "systempresets"));
        roots.push(nativeJoin(macApplications, directory, "MediaIO", "systempresets"));
      }
    }
  } catch { /* Windows has no /Applications directory. */ }

  const queue = roots.map((path) => ({ path, depth: 0 }));
  const visited = new Set<string>();
  const wavPresets: string[] = [];
  let inspected = 0;
  const encoder = ppro.EncoderManager.getManager();

  while (queue.length && inspected < 2500) {
    const current = queue.shift();
    if (!current || visited.has(current.path) || current.depth > 6) continue;
    visited.add(current.path);
    let entries: string[];
    try { entries = await fs.readdir(current.path); } catch { continue; }

    for (const entry of entries) {
      if (++inspected > 2500) break;
      const fullPath = nativeJoin(current.path, entry);
      let stat: { size: number; isDirectory?: () => boolean; isFile?: () => boolean };
      try { stat = await fs.lstat(fullPath); } catch { continue; }
      if (stat.isDirectory?.()) {
        queue.push({ path: fullPath, depth: current.depth + 1 });
        continue;
      }
      if (!/\\.epr$/i.test(entry)) continue;
      try {
        const extension = String(await encoder.getExportFileExtension(sequence, fullPath)).toLowerCase().replace(/^\\./, "");
        if (extension === "wav") wavPresets.push(fullPath);
      } catch { /* Not a readable preset for this Premiere installation. */ }
    }
  }

  const preferred = wavPresets.find((path) => /waveform|pcm|wav/i.test(path));
  if (preferred) return preferred;
  if (wavPresets.length) return wavPresets[0] as string;
  throw new Error(`No WAV export preset was found. Searched ${roots.length} Premiere/Media Encoder preset locations and inspected ${inspected} entries. Verify that the Waveform Audio export preset is installed.`);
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
  try {
    setStatus("Locating Premiere's built-in WAV preset…");
    const presetPath = await findWavPreset(sequence);
    setStatus("Rendering audio from Premiere using a verified WAV preset…");
    const encoder = ppro.EncoderManager.getManager();
    const extension = String(await encoder.getExportFileExtension(sequence, presetPath)).toLowerCase();
    if (!extension.includes("wav")) throw new Error(`Selected export preset is not WAV (${extension || "unknown format"}).`);
    const accepted = await encoder.exportSequence(
      sequence,
      ppro.Constants.ExportType.IMMEDIATELY,
      outputPath,
      presetPath,
      true
    );
    if (!accepted) throw new Error("Premiere rejected the audio export. Confirm the sequence is active and Premiere's audio export components are available.");
    setStatus("Waiting for Premiere to finish rendering audio…");
    await waitForStableFile(outputPath);
    const data = await fs.readFile(outputPath);
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (bytes.length <= 44) throw new Error("Premiere created an empty WAV file. Check that the selected clip contains audible audio.");
    return bytes;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Premiere audio export failed: ${message}`);
  } finally {
    await removeFile(outputPath);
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
  if (running || startingTranscription) return;
  startingTranscription = true;
  try {
    // Refresh Premiere's active selection before starting the export.
    await refreshContext();
    if (!activeSequence) return;
  } finally {
    startingTranscription = false;
  }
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
    const detail = error instanceof Error ? error.message : String(error);
    setStatus("Transcription failed · " + detail);
  } finally {
    setBusy(false);
    updateSourceControls();
  }
}

function compareVersions(left: string, right: string): number {
  const a = left.replace(/^v/i, "").split(".").map((part) => Number.parseInt(part, 10) || 0);
  const b = right.replace(/^v/i, "").split(".").map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < 3; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference) return difference > 0 ? 1 : -1;
  }
  return 0;
}

async function checkForUpdates(): Promise<void> {
  if (checkUpdatesButton) checkUpdatesButton.disabled = true;
  if (installUpdateButton) installUpdateButton.hidden = true;
  pendingUpdate = null;
  if (updateStatus) updateStatus.textContent = "Checking the latest stable version…";
  try {
    const response = await fetch(RELEASE_API, { headers: { Accept: "application/vnd.github+json" } });
    if (response.status === 404) throw new Error("No stable release has been published yet.");
    if (!response.ok) throw new Error(`Update check failed (HTTP ${response.status}).`);
    const release = await response.json() as LatestRelease;
    if (release.draft || release.prerelease) throw new Error("No stable release is currently available.");
    const latestVersion = release.tag_name.replace(/^v/i, "");
    if (compareVersions(latestVersion, APP_VERSION) <= 0) {
      if (updateStatus) updateStatus.textContent = `You're up to date · v${APP_VERSION}`;
      return;
    }
    const ccx = release.assets.find((asset) => asset.name.toLowerCase() === `s2s-persian-${latestVersion}.ccx`.toLowerCase())
      ?? release.assets.find((asset) => asset.name.toLowerCase().endsWith(".ccx"));
    const checksum = release.assets.find((asset) => asset.name.toLowerCase() === `s2s-persian-${latestVersion}.ccx.sha256`.toLowerCase())
      ?? release.assets.find((asset) => asset.name.toLowerCase().endsWith(".sha256"));
    if (!ccx || !checksum) throw new Error("The latest release is missing its CCX installer or SHA-256 checksum.");
    pendingUpdate = { version: latestVersion, ccx, checksum };
    if (updateStatus) updateStatus.textContent = `Update available · v${latestVersion}. Download and install when you're ready.`;
    if (installUpdateButton) {
      installUpdateButton.textContent = `Download & install v${latestVersion}`;
      installUpdateButton.hidden = false;
    }
  } catch (error) {
    if (updateStatus) updateStatus.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    if (checkUpdatesButton) checkUpdatesButton.disabled = false;
  }
}

async function downloadAndInstallUpdate(): Promise<void> {
  if (!pendingUpdate || !installUpdateButton) return;
  installUpdateButton.disabled = true;
  if (updateStatus) updateStatus.textContent = `Downloading S2S Persian v${pendingUpdate.version}…`;
  try {
    const [packageResponse, checksumResponse] = await Promise.all([
      fetch(pendingUpdate.ccx.browser_download_url),
      fetch(pendingUpdate.checksum.browser_download_url)
    ]);
    if (!packageResponse.ok) throw new Error(`Update download failed (HTTP ${packageResponse.status}).`);
    if (!checksumResponse.ok) throw new Error(`Checksum download failed (HTTP ${checksumResponse.status}).`);
    const packageBytes = new Uint8Array(await packageResponse.arrayBuffer());
    const checksumText = await checksumResponse.text();
    const expectedHash = checksumText.trim().split(/\\s+/)[0]?.toLowerCase();
    const digest = await crypto.subtle.digest("SHA-256", packageBytes);
    const actualHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (!expectedHash || expectedHash !== actualHash) throw new Error("Update package integrity check failed. The installer was not opened.");
    const { localFileSystem, formats } = uxp.storage;
    const folder = await localFileSystem.getDataFolder();
    const filename = `S2S-Persian-${pendingUpdate.version}.ccx`;
    const file = await folder.createFile(filename, { overwrite: true });
    await file.write(packageBytes, { format: formats.binary });
    const result = await uxp.shell.openPath(file.nativePath, "Open the verified S2S Persian update package with Adobe Creative Cloud Desktop.");
    if (result) throw new Error(String(result));
    if (updateStatus) updateStatus.textContent = "Installer opened. Confirm the update in Creative Cloud Desktop; restart Premiere after installation.";
  } catch (error) {
    if (updateStatus) updateStatus.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    installUpdateButton.disabled = false;
  }
}

sourceSelect?.addEventListener("change", updateSourceControls);
refreshButton?.addEventListener("click", () => { void refreshContext(); });
transcribeButton?.addEventListener("click", () => { void transcribe(); });
checkUpdatesButton?.addEventListener("click", () => { void checkForUpdates(); });
installUpdateButton?.addEventListener("click", () => { void downloadAndInstallUpdate(); });
void refreshContext();
