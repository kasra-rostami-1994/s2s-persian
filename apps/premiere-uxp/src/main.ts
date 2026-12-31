declare const require: (id: string) => any;

type UxpFileEntry = {
  name: string;
  nativePath?: string;
  read?: (options?: { format?: string }) => Promise<ArrayBuffer | Uint8Array>;
};

const chooseButton = document.querySelector<HTMLButtonElement>("#choose-audio");
const selectedFileLabel = document.querySelector<HTMLElement>("#selected-file");
const statusLabel = document.querySelector<HTMLElement>("#status");

function setStatus(message: string): void {
  if (statusLabel) statusLabel.textContent = message;
}

async function chooseAudioFile(): Promise<void> {
  try {
    const { localFileSystem } = require("uxp").storage;
    const file = await localFileSystem.getFileForOpening({
      types: ["wav", "mp3", "m4a", "aac", "mp4"]
    }) as UxpFileEntry | null;

    if (!file) {
      setStatus("No file selected.");
      return;
    }

    if (selectedFileLabel) {
      selectedFileLabel.textContent = file.name;
    }
    setStatus("Audio file selected. Local decoding and transcription are not connected yet.");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Could not open the file picker: ${message}`);
  }
}

chooseButton?.addEventListener("click", () => {
  void chooseAudioFile();
});

setStatus("S2S Persian prototype panel loaded.");
