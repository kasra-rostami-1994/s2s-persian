import { toSrt } from "@s2s-persian/subtitles";
import type { AudioInput, SpeechLanguage, Transcript, TranscriptSegment } from "@s2s-persian/core";
import { readAudioFile, releaseWhisperRuntime, transcribeAudioInput } from "./asr.js";
import { releaseTinyAsrRuntime, transcribeTinyAsr } from "./tinyasr.js";
import { exportActiveSequenceAudio, importSrtToProject, insertTranscriptAsMogrt } from "./premiere.js";
import { checkAndInstallUpdate } from "./updater.js";

declare const require: (id: string) => any;

type UxpFileEntry = {
  name: string;
  nativePath?: string;
  read: (options?: { format?: unknown }) => Promise<ArrayBuffer | Uint8Array>;
  write: (data: string | ArrayBuffer | Uint8Array, options?: { format?: unknown }) => Promise<void>;
};
type EngineKey = "tinyasr" | "whisper";

let selectedAudio: UxpFileEntry | null = null;
let transcript: Transcript | null = null;
let comparisonResults: Partial<Record<EngineKey, Transcript>> = {};
let comparisonErrors: Partial<Record<EngineKey, string>> = {};
let comparisonDurations: Partial<Record<EngineKey, number>> = {};
let activeComparisonEngine: EngineKey = "tinyasr";

const chooseButton = document.querySelector<HTMLButtonElement>("#choose-audio");
const transcribeButton = document.querySelector<HTMLButtonElement>("#transcribe");
const sequenceButton = document.querySelector<HTMLButtonElement>("#transcribe-sequence");
const exportButton = document.querySelector<HTMLButtonElement>("#export-srt");
const importSrtButton = document.querySelector<HTMLButtonElement>("#import-srt");
const insertGraphicsButton = document.querySelector<HTMLButtonElement>("#insert-graphics");
const updateButton = document.querySelector<HTMLButtonElement>("#update-plugin");
const selectedFileLabel = document.querySelector<HTMLElement>("#selected-file");
const statusLabel = document.querySelector<HTMLElement>("#status");
const editor = document.querySelector<HTMLElement>("#transcript-editor");
const languageSelect = document.querySelector<HTMLSelectElement>("#language");
const engineSelect = document.querySelector<HTMLSelectElement>("#engine");
const comparisonTabs = document.querySelector<HTMLElement>("#comparison-tabs");

function configureHostFeatures(): void {
  try {
    const hostVersion = String(require("uxp").host?.version ?? "0");
    const hostMajor = Number.parseInt(hostVersion.split(".")[0] ?? "0", 10);
    if (insertGraphicsButton) insertGraphicsButton.hidden = !Number.isFinite(hostMajor) || hostMajor < 27;
  } catch {
    if (insertGraphicsButton) insertGraphicsButton.hidden = true;
  }
}

configureHostFeatures();

function setStatus(message: string): void {
  if (statusLabel) statusLabel.textContent = message;
}

function formatTime(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const millis = milliseconds % 1000;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

function renderTranscript(): void {
  if (!editor || !transcript) return;
  editor.replaceChildren();
  transcript.segments.forEach((segment: TranscriptSegment, index: number) => {
    const row = document.createElement("section");
    row.className = "segment";
    const time = document.createElement("div");
    time.className = "segment-time";
    time.textContent = `${formatTime(segment.startMs)} → ${formatTime(segment.endMs)}`;
    const text = document.createElement("textarea");
    text.className = "segment-text";
    text.rows = 2;
    text.dir = "auto";
    text.style.textAlign = "start";
    text.style.unicodeBidi = "plaintext";
    text.value = segment.text;
    text.setAttribute("aria-label", `Subtitle ${index + 1}`);
    text.addEventListener("input", () => { segment.text = text.value; });
    row.append(time, text);
    editor.appendChild(row);
  });
  if (exportButton) exportButton.disabled = transcript.segments.length === 0;
  if (importSrtButton) importSrtButton.disabled = transcript.segments.length === 0;
  if (insertGraphicsButton) insertGraphicsButton.disabled = transcript.segments.length === 0;
}

function renderComparisonTabs(): void {
  if (!comparisonTabs) return;
  comparisonTabs.replaceChildren();
  if (engineSelect?.value !== "compare") {
    comparisonTabs.hidden = true;
    return;
  }
  comparisonTabs.hidden = false;
  const entries: Array<{ key: EngineKey; label: string }> = [
    { key: "tinyasr", label: "TinyASR" },
    { key: "whisper", label: "Whisper" }
  ];
  for (const entry of entries) {
    const result = comparisonResults[entry.key];
    const error = comparisonErrors[entry.key];
    const button = document.createElement("button");
    button.type = "button";
    button.className = entry.key === activeComparisonEngine ? "comparison-tab active" : "comparison-tab";
    button.disabled = !result;
    const duration = comparisonDurations[entry.key];
    const elapsed = typeof duration === "number" ? `${(duration / 1000).toFixed(1)}s` : "";
    button.textContent = result
      ? `${entry.label} · ${elapsed} · ${result.segments.length} segments`
      : `${entry.label} · ${error ? "failed" : "pending"}`;
    if (error) button.title = error;
    button.addEventListener("click", () => {
      if (!result) return;
      activeComparisonEngine = entry.key;
      transcript = result;
      renderComparisonTabs();
      renderTranscript();
      setStatus(`Showing ${entry.label} result. Edit it if needed, then export the selected result as SRT.`);
    });
    comparisonTabs.appendChild(button);
  }
}

function resetTranscripts(): void {
  transcript = null;
  comparisonResults = {};
  comparisonErrors = {};
  comparisonDurations = {};
  activeComparisonEngine = "tinyasr";
  if (editor) editor.replaceChildren();
  if (comparisonTabs) {
    comparisonTabs.replaceChildren();
    comparisonTabs.hidden = true;
  }
  if (exportButton) exportButton.disabled = true;
  if (importSrtButton) importSrtButton.disabled = true;
  if (insertGraphicsButton) insertGraphicsButton.disabled = true;
}

async function chooseAudioFile(): Promise<void> {
  try {
    const { localFileSystem } = require("uxp").storage;
    const file = await localFileSystem.getFileForOpening({ types: ["wav"] }) as UxpFileEntry | null;
    if (!file) {
      setStatus("No file selected.");
      return;
    }
    selectedAudio = file;
    resetTranscripts();
    if (selectedFileLabel) selectedFileLabel.textContent = file.name;
    if (transcribeButton) transcribeButton.disabled = false;
    setStatus("WAV selected. Choose TinyASR, Whisper, or Compare both.");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Could not open the file picker: ${message}`);
  }
}

async function transcribeWithEngine(input: AudioInput, engine: EngineKey, language: SpeechLanguage): Promise<Transcript> {
  if (engine === "tinyasr") return transcribeTinyAsr(input, language, setStatus);
  return transcribeAudioInput(input, language, setStatus);
}

async function runEngines(input: AudioInput): Promise<void> {
  resetTranscripts();
  const language = (languageSelect?.value ?? "auto") as SpeechLanguage;
  const selectedEngine = (engineSelect?.value ?? "whisper") as "tinyasr" | "whisper" | "compare";

  if (selectedEngine === "compare") {
    for (const engine of ["tinyasr", "whisper"] as const) {
      const startedAt = performance.now();
      try {
        setStatus(engine === "tinyasr"
          ? "Comparison 1/2 · Running TinyASR locally…"
          : "Comparison 2/2 · Running Whisper locally…");
        comparisonResults[engine] = await transcribeWithEngine(input, engine, language);
      } catch (error) {
        comparisonErrors[engine] = error instanceof Error ? error.message : String(error);
      } finally {
        comparisonDurations[engine] = performance.now() - startedAt;
        if (engine === "tinyasr") await releaseTinyAsrRuntime().catch(() => undefined);
        else await releaseWhisperRuntime().catch(() => undefined);
      }
      renderComparisonTabs();
    }
    const firstAvailable = comparisonResults.tinyasr ? "tinyasr" : "whisper";
    const selected = comparisonResults[firstAvailable];
    if (!selected) {
      throw new Error(`Both engines failed. TinyASR: ${comparisonErrors.tinyasr ?? "unknown error"} · Whisper: ${comparisonErrors.whisper ?? "unknown error"}`);
    }
    activeComparisonEngine = firstAvailable;
    transcript = selected;
    renderComparisonTabs();
    renderTranscript();
    const failed = Object.entries(comparisonErrors).map(([engine, message]) => `${engine}: ${message}`).join(" · ");
    const tinyTime = ((comparisonDurations.tinyasr ?? 0) / 1000).toFixed(1);
    const whisperTime = ((comparisonDurations.whisper ?? 0) / 1000).toFixed(1);
    setStatus(failed
      ? `Comparison finished with one available result. TinyASR: ${tinyTime}s · Whisper: ${whisperTime}s. ${failed}`
      : `Comparison complete. TinyASR: ${tinyTime}s · Whisper: ${whisperTime}s. Switch results, edit the selected transcript, and export it as SRT.`);
    return;
  }

  const engine = selectedEngine;
  transcript = await transcribeWithEngine(input, engine, language);
  renderTranscript();
  setStatus(`${engine === "tinyasr" ? "TinyASR" : "Whisper"} transcription complete · ${transcript.segments.length} subtitle segments. Review the text before export.`);
}

async function runTranscription(): Promise<void> {
  if (!selectedAudio) return;
  if (transcribeButton) transcribeButton.disabled = true;
  if (chooseButton) chooseButton.disabled = true;
  if (engineSelect) engineSelect.disabled = true;
  if (languageSelect) languageSelect.disabled = true;
  try {
    const input = await readAudioFile(selectedAudio, setStatus);
    await runEngines(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Transcription failed: ${message}`);
  } finally {
    if (transcribeButton) transcribeButton.disabled = !selectedAudio;
    if (chooseButton) chooseButton.disabled = false;
    if (engineSelect) engineSelect.disabled = false;
    if (languageSelect) languageSelect.disabled = false;
  }
}

async function runSequenceTranscription(): Promise<void> {
  if (sequenceButton) sequenceButton.disabled = true;
  if (chooseButton) chooseButton.disabled = true;
  if (transcribeButton) transcribeButton.disabled = true;
  if (engineSelect) engineSelect.disabled = true;
  if (languageSelect) languageSelect.disabled = true;
  try {
    const input = await exportActiveSequenceAudio(setStatus);
    await runEngines(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Sequence transcription failed: ${message}`);
  } finally {
    if (sequenceButton) sequenceButton.disabled = false;
    if (chooseButton) chooseButton.disabled = false;
    if (transcribeButton) transcribeButton.disabled = !selectedAudio;
    if (engineSelect) engineSelect.disabled = false;
    if (languageSelect) languageSelect.disabled = false;
  }
}

async function exportSrt(): Promise<void> {
  if (!transcript) return;
  try {
    const { localFileSystem, formats } = require("uxp").storage;
    const destination = await localFileSystem.getFileForSaving("s2s-persian-subtitles.srt");
    if (!destination) return;
    await destination.write(toSrt(transcript), { format: formats.utf8 });
    const engineLabel = engineSelect?.value === "compare" ? activeComparisonEngine : engineSelect?.value ?? "selected";
    setStatus(`UTF-8 SRT exported successfully from ${engineLabel}.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Could not export SRT: ${message}`);
  }
}


async function importSrtIntoPremiere(): Promise<void> {
  if (!transcript) return;
  if (importSrtButton) importSrtButton.disabled = true;
  try {
    const imported = await importSrtToProject(toSrt(transcript), setStatus);
    if (!imported) {
      setStatus("SRT save/import cancelled.");
      return;
    }
    setStatus("SRT saved and imported into the active Premiere Project panel. Drag it onto the sequence to create a native caption track.");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Could not import SRT into Premiere: ${message}`);
  } finally {
    if (importSrtButton) importSrtButton.disabled = !transcript?.segments.length;
  }
}

async function insertGraphicText(): Promise<void> {
  if (!transcript) return;
  if (insertGraphicsButton) insertGraphicsButton.disabled = true;
  try {
    const { localFileSystem } = require("uxp").storage;
    const template = await localFileSystem.getFileForOpening({ types: ["mogrt"] });
    if (!template) return;
    if (!template.nativePath) throw new Error("Premiere could not resolve the selected MOGRT path.");
    const count = await insertTranscriptAsMogrt(template.nativePath, transcript, setStatus);
    setStatus(`Inserted ${count} editable MOGRT text clips on a new video track. The Premiere project has been saved.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Could not create graphic text layers: ${message}`);
  } finally {
    if (insertGraphicsButton) insertGraphicsButton.disabled = !transcript?.segments.length;
  }
}

async function updatePlugin(): Promise<void> {
  if (updateButton) updateButton.disabled = true;
  try {
    await checkAndInstallUpdate(setStatus);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Update unavailable: ${message}`);
  } finally {
    if (updateButton) updateButton.disabled = false;
  }
}

try {
  const savedEngine = localStorage.getItem("s2s-persian.engine");
  if (engineSelect) {
    engineSelect.value = ["tinyasr", "whisper", "compare"].includes(savedEngine ?? "")
      ? savedEngine as "tinyasr" | "whisper" | "compare"
      : "whisper";
  }
} catch {
  // Settings storage is optional; Whisper Base remains the default.
}
engineSelect?.addEventListener("change", () => {
  try { localStorage.setItem("s2s-persian.engine", engineSelect.value); } catch {}
  resetTranscripts();
});
chooseButton?.addEventListener("click", () => void chooseAudioFile());
transcribeButton?.addEventListener("click", () => void runTranscription());
sequenceButton?.addEventListener("click", () => void runSequenceTranscription());
exportButton?.addEventListener("click", () => void exportSrt());
importSrtButton?.addEventListener("click", () => void importSrtIntoPremiere());
insertGraphicsButton?.addEventListener("click", () => void insertGraphicText());
updateButton?.addEventListener("click", () => void updatePlugin());
try {
  const { entrypoints } = require("uxp");
  entrypoints?.setup?.({
    panels: {
      s2sPersianPanel: {
        create: () => setStatus("S2S Persian panel initialized in Premiere Pro 2026."),
        show: () => setStatus("S2S Persian 0.4.1 is ready · Whisper Base default, TinyASR selectable.")
      }
    }
  });
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  setStatus("Panel lifecycle registration warning: " + message);
}
setStatus("S2S Persian 0.4.1 · Premiere Pro 2026 · Whisper Base default, TinyASR selectable.");
