import type { AudioInput, SpeechLanguage, Transcript } from "@s2s-persian/core";
import { transcribeTinyAsr } from "./tinyasr.js";
declare const require: (id: string) => any;
type UxpFile = { name: string; read: (options?: { format?: unknown }) => Promise<ArrayBuffer | Uint8Array> };
const chooseButton = document.querySelector<HTMLButtonElement>("#choose-audio");
const transcribeButton = document.querySelector<HTMLButtonElement>("#transcribe");
const languageSelect = document.querySelector<HTMLSelectElement>("#language");
const selectedFileLabel = document.querySelector<HTMLElement>("#selected-file");
const statusLabel = document.querySelector<HTMLElement>("#status");
const transcriptOutput = document.querySelector<HTMLTextAreaElement>("#transcript");
let selectedFile: UxpFile | null = null;
let running = false;
function setStatus(message: string): void { if (statusLabel) statusLabel.textContent = message; }
function asArrayBuffer(data: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (data instanceof ArrayBuffer) return data;
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}
async function chooseAudio(): Promise<void> {
  try {
    const { localFileSystem } = require("uxp").storage;
    const file = await localFileSystem.getFileForOpening({ types: ["wav"] }) as UxpFile | null;
    if (!file) { setStatus("No file selected."); return; }
    selectedFile = file;
    if (selectedFileLabel) selectedFileLabel.textContent = file.name;
    if (transcribeButton) transcribeButton.disabled = false;
    if (transcriptOutput) transcriptOutput.value = "";
    setStatus("WAV selected. Ready to transcribe.");
  } catch (error) { setStatus("Could not open audio file: " + (error instanceof Error ? error.message : String(error))); }
}
async function transcribe(): Promise<void> {
  if (!selectedFile || running) return;
  running = true;
  if (chooseButton) chooseButton.disabled = true;
  if (transcribeButton) transcribeButton.disabled = true;
  if (languageSelect) languageSelect.disabled = true;
  if (transcriptOutput) transcriptOutput.value = "";
  try {
    setStatus("Reading audio file…");
    const { formats } = require("uxp").storage;
    const bytes = asArrayBuffer(await selectedFile.read({ format: formats.binary }));
    const input: AudioInput = { data: new Uint8Array(bytes), mimeType: "audio/wav", fileName: selectedFile.name };
    const language = (languageSelect?.value ?? "auto") as SpeechLanguage;
    const result: Transcript = await transcribeTinyAsr(input, language, setStatus);
    if (transcriptOutput) transcriptOutput.value = result.segments.map(segment =>
      "[" + (segment.startMs / 1000).toFixed(2) + " – " + (segment.endMs / 1000).toFixed(2) + "] " + segment.text
    ).join("\n");
    setStatus("Transcription complete · " + result.segments.length + " segments · " + result.language.toUpperCase());
  } catch (error) { setStatus("Transcription failed: " + (error instanceof Error ? error.message : String(error))); }
  finally {
    running = false;
    if (chooseButton) chooseButton.disabled = false;
    if (transcribeButton) transcribeButton.disabled = !selectedFile;
    if (languageSelect) languageSelect.disabled = false;
  }
}
chooseButton?.addEventListener("click", () => { void chooseAudio(); });
transcribeButton?.addEventListener("click", () => { void transcribe(); });
setStatus("S2S Persian 0.6.0 ready · TinyASR is available.");
