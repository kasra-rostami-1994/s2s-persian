import { toSrt } from "@s2s-persian/subtitles";
import type { SpeechLanguage, Transcript, TranscriptSegment } from "@s2s-persian/core";
import { transcribeAudioFile, transcribeAudioInput } from "./asr.js";
import { exportActiveSequenceAudio } from "./premiere.js";
import { checkAndInstallUpdate } from "./updater.js";

declare const require: (id: string) => any;

type UxpFileEntry = {
  name: string;
  nativePath?: string;
  read: (options?: { format?: unknown }) => Promise<ArrayBuffer | Uint8Array>;
  write: (data: string | ArrayBuffer | Uint8Array, options?: { format?: unknown }) => Promise<void>;
};

let selectedAudio: UxpFileEntry | null = null;
let transcript: Transcript | null = null;

const chooseButton = document.querySelector<HTMLButtonElement>("#choose-audio");
const transcribeButton = document.querySelector<HTMLButtonElement>("#transcribe");
const sequenceButton = document.querySelector<HTMLButtonElement>("#transcribe-sequence");
const exportButton = document.querySelector<HTMLButtonElement>("#export-srt");
const updateButton = document.querySelector<HTMLButtonElement>("#update-plugin");
const selectedFileLabel = document.querySelector<HTMLElement>("#selected-file");
const statusLabel = document.querySelector<HTMLElement>("#status");
const editor = document.querySelector<HTMLElement>("#transcript-editor");
const languageSelect = document.querySelector<HTMLSelectElement>("#language");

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
    transcript = null;
    if (selectedFileLabel) selectedFileLabel.textContent = file.name;
    if (transcribeButton) transcribeButton.disabled = false;
    if (exportButton) exportButton.disabled = true;
    if (editor) editor.replaceChildren();
    setStatus("WAV selected. Ready for local transcription.");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Could not open the file picker: ${message}`);
  }
}

async function runTranscription(): Promise<void> {
  if (!selectedAudio) return;
  if (transcribeButton) transcribeButton.disabled = true;
  if (chooseButton) chooseButton.disabled = true;
  try {
    const language = (languageSelect?.value ?? "auto") as SpeechLanguage;
    transcript = await transcribeAudioFile(selectedAudio, language, setStatus);
    renderTranscript();
    setStatus(`Transcription complete · ${transcript.segments.length} subtitle segments. Review the text before export.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Transcription failed: ${message}`);
  } finally {
    if (transcribeButton) transcribeButton.disabled = !selectedAudio;
    if (chooseButton) chooseButton.disabled = false;
  }
}


async function runSequenceTranscription(): Promise<void> {
  if (sequenceButton) sequenceButton.disabled = true;
  if (chooseButton) chooseButton.disabled = true;
  if (transcribeButton) transcribeButton.disabled = true;
  try {
    const language = (languageSelect?.value ?? "auto") as SpeechLanguage;
    const input = await exportActiveSequenceAudio(setStatus);
    transcript = await transcribeAudioInput(input, language, setStatus);
    renderTranscript();
    setStatus("Sequence transcription complete · " + transcript.segments.length + " subtitle segments. Review the text before export.");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus("Sequence transcription failed: " + message);
  } finally {
    if (sequenceButton) sequenceButton.disabled = false;
    if (chooseButton) chooseButton.disabled = false;
    if (transcribeButton) transcribeButton.disabled = !selectedAudio;
  }
}

async function exportSrt(): Promise<void> {
  if (!transcript) return;
  try {
    const { localFileSystem, formats } = require("uxp").storage;
    const destination = await localFileSystem.getFileForSaving("s2s-persian-subtitles.srt");
    if (!destination) return;
    await destination.write(toSrt(transcript), { format: formats.utf8 });
    setStatus("UTF-8 SRT exported successfully.");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Could not export SRT: ${message}`);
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

chooseButton?.addEventListener("click", () => void chooseAudioFile());
transcribeButton?.addEventListener("click", () => void runTranscription());
sequenceButton?.addEventListener("click", () => void runSequenceTranscription());
exportButton?.addEventListener("click", () => void exportSrt());
updateButton?.addEventListener("click", () => void updatePlugin());
setStatus("S2S Persian 0.2.0 · Premiere Pro 2026 · local Whisper engine.");
