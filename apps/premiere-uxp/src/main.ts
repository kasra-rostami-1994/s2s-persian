import { checkAndInstallUpdate } from "./updater.js";

declare const require: (id: string) => any;

type UxpFileEntry = {
  name: string;
  nativePath?: string;
  read?: (options?: { format?: string }) => Promise<ArrayBuffer | Uint8Array>;
};

const chooseButton = document.querySelector<HTMLButtonElement>("#choose-audio");
const updateButton = document.querySelector<HTMLButtonElement>("#update-plugin");
const selectedFileLabel = document.querySelector<HTMLElement>("#selected-file");
const statusLabel = document.querySelector<HTMLElement>("#status");

function setStatus(message: string): void {
  if (statusLabel) statusLabel.textContent = message;
}

async function chooseAudioFile(): Promise<void> {
  try {
    const { localFileSystem } = require("uxp").storage;
    const file = await localFileSystem.getFileForOpening({ types: ["wav"] }) as UxpFileEntry | null;
    if (!file) {
      setStatus("No file selected.");
      return;
    }
    if (selectedFileLabel) selectedFileLabel.textContent = file.name;
    setStatus("WAV file selected. The transcription engine is being integrated.");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Could not open the file picker: ${message}`);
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
updateButton?.addEventListener("click", () => void updatePlugin());
setStatus("S2S Persian 0.2.0 · Premiere Pro 2026 target.");
