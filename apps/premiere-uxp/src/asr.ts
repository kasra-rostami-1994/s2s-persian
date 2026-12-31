import type { AudioInput, SpeechLanguage, Transcript, TranscriptSegment } from "@s2s-persian/core";

declare const require: (id: string) => any;

type UxpFile = {
  name: string;
  read: (options?: { format?: unknown }) => Promise<ArrayBuffer | Uint8Array>;
};

type WhisperModule = {
  FS: { writeFile(path: string, data: Uint8Array): void };
  init(path: string): boolean;
  transcribe(audio: Float32Array, language: string): string;
  free(): void;
};

const MODEL_FILE = "ggml-base.bin";
const MODEL_URL = "https://huggingface.co/ggerganov/whisper.cpp/resolve/fb5ed9369c26eaf08392504d8446da431e0fffb9/ggml-base.bin";
const MODEL_SHA256 = "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe";
const MODEL_MIN_BYTES = 100 * 1024 * 1024;

let whisperModulePromise: Promise<WhisperModule> | undefined;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(data: ArrayBuffer): Promise<string> {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", data)));
}

function asArrayBuffer(data: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (data instanceof ArrayBuffer) return data;
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}

export function decodeAudioInput(buffer: ArrayBuffer): Float32Array {
  const view = new DataView(buffer);
  const readFourCC = (offset: number) => String.fromCharCode(
    view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3)
  );

  if (buffer.byteLength < 44 || readFourCC(0) !== "RIFF" || readFourCC(8) !== "WAVE") {
    throw new Error("The selected file is not a valid RIFF/WAVE audio file.");
  }
  if (buffer.byteLength > 256 * 1024 * 1024) {
    throw new Error("The WAV file exceeds the 256 MiB safety limit for this build.");
  }

  let offset = 12;
  let format = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let blockAlign = 0;
  let dataOffset = -1;
  let dataLength = 0;

  while (offset + 8 <= view.byteLength) {
    const chunkName = readFourCC(offset);
    const chunkLength = view.getUint32(offset + 4, true);
    const payload = offset + 8;
    if (chunkLength > view.byteLength - payload) {
      throw new Error("The WAV file contains a truncated chunk.");
    }

    if (chunkName === "fmt ") {
      if (chunkLength < 16) throw new Error("The WAV format chunk is incomplete.");
      format = view.getUint16(payload, true);
      channels = view.getUint16(payload + 2, true);
      sampleRate = view.getUint32(payload + 4, true);
      blockAlign = view.getUint16(payload + 12, true);
      bitsPerSample = view.getUint16(payload + 14, true);

      if (format === 0xfffe) {
        if (chunkLength < 40) throw new Error("The extensible WAV format chunk is incomplete.");
        format = view.getUint16(payload + 24, true);
      }
    } else if (chunkName === "data") {
      dataOffset = payload;
      dataLength = chunkLength;
    }

    offset = payload + chunkLength + (chunkLength % 2);
  }

  const supportedPcm = format === 1 && [8, 16, 24, 32].includes(bitsPerSample);
  const supportedFloat = format === 3 && [32, 64].includes(bitsPerSample);
  if (dataOffset < 0 || dataOffset + dataLength > view.byteLength ||
      (!supportedPcm && !supportedFloat) || ![1, 2].includes(channels) ||
      sampleRate < 8000 || sampleRate > 192000) {
    throw new Error("Supported WAV input: PCM 8/16/24/32-bit or IEEE float32/64, mono or stereo, 8–192 kHz.");
  }

  const bytesPerSample = bitsPerSample / 8;
  if (blockAlign !== bytesPerSample * channels) {
    throw new Error("The WAV channel layout or block alignment is invalid.");
  }
  const frameCount = Math.floor(dataLength / blockAlign);
  if (frameCount === 0 || dataLength % blockAlign !== 0) {
    throw new Error("The WAV data chunk is empty or has an incomplete audio frame.");
  }
  const durationSeconds = frameCount / sampleRate;
  if (durationSeconds > 600) throw new Error("Audio is limited to 10 minutes per transcription in this build.");

  const mono = new Float32Array(frameCount);
  for (let frame = 0; frame < frameCount; frame += 1) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      const position = dataOffset + (frame * channels + channel) * bytesPerSample;
      let sample: number;
      if (format === 3) {
        sample = bitsPerSample === 32
          ? view.getFloat32(position, true)
          : view.getFloat64(position, true);
      } else if (bitsPerSample === 8) {
        sample = (view.getUint8(position) - 128) / 128;
      } else if (bitsPerSample === 16) {
        sample = view.getInt16(position, true) / 32768;
      } else if (bitsPerSample === 24) {
        let value = view.getUint8(position) |
          (view.getUint8(position + 1) << 8) |
          (view.getUint8(position + 2) << 16);
        if (value & 0x800000) value -= 0x1000000;
        sample = value / 8388608;
      } else {
        sample = view.getInt32(position, true) / 2147483648;
      }
      sum += Number.isFinite(sample) ? Math.max(-1, Math.min(1, sample)) : 0;
    }
    mono[frame] = sum / channels;
  }

  if (sampleRate === 16000) return mono;
  const outputLength = Math.floor(frameCount * 16000 / sampleRate);
  const resampled = new Float32Array(outputLength);
  const ratio = sampleRate / 16000;
  for (let index = 0; index < outputLength; index += 1) {
    const sourcePosition = index * ratio;
    const left = Math.floor(sourcePosition);
    const right = Math.min(left + 1, frameCount - 1);
    const fraction = sourcePosition - left;
    resampled[index] = (mono[left] ?? 0) * (1 - fraction) + (mono[right] ?? 0) * fraction;
  }
  return resampled;
}

async function loadModelBytes(onProgress: (message: string) => void): Promise<ArrayBuffer> {
  const { localFileSystem, formats } = require("uxp").storage;
  const dataFolder = await localFileSystem.getDataFolder();
  let modelFile: any;
  try {
    modelFile = await dataFolder.getEntry(MODEL_FILE);
    const cached = asArrayBuffer(await modelFile.read({ format: formats.binary }));
    if (cached.byteLength >= MODEL_MIN_BYTES && await sha256(cached) === MODEL_SHA256) return cached;
    await modelFile.delete();
  } catch {
    modelFile = undefined;
  }

  onProgress("Downloading the multilingual Whisper base model (about 142 MiB)…");
  const response = await fetch(MODEL_URL);
  if (!response.ok) throw new Error(`Model download failed (HTTP ${response.status}).`);
  const downloaded = await response.arrayBuffer();
  if (downloaded.byteLength < MODEL_MIN_BYTES) throw new Error("The downloaded model is incomplete.");
  if (await sha256(downloaded) !== MODEL_SHA256) throw new Error("Whisper model checksum verification failed.");

  modelFile = await dataFolder.createFile(MODEL_FILE, { overwrite: true });
  await modelFile.write(downloaded, { format: formats.binary });
  return downloaded;
}

async function loadWhisper(onProgress: (message: string) => void): Promise<WhisperModule> {
  if (whisperModulePromise) return whisperModulePromise;
  whisperModulePromise = (async () => {
    onProgress("Loading the local Whisper WebAssembly runtime…");
    if (!(globalThis as any).createS2SWhisper) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "./dist/whisper.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Whisper WebAssembly runtime is missing. Rebuild the Premiere 2026 package."));
        document.head.appendChild(script);
      });
    }

    const factory = (globalThis as any).createS2SWhisper;
    if (typeof factory !== "function") throw new Error("Whisper runtime factory was not found.");
    const runtime = await factory({ print: () => undefined, printErr: () => undefined }) as WhisperModule;
    const model = await loadModelBytes(onProgress);
    onProgress("Preparing the local Whisper model in memory…");
    runtime.FS.writeFile(`/${MODEL_FILE}`, new Uint8Array(model));
    if (!runtime.init(`/${MODEL_FILE}`)) throw new Error("Whisper could not initialize the downloaded model.");
    return runtime;
  })().catch((error) => {
    whisperModulePromise = undefined;
    throw error;
  });
  return whisperModulePromise;
}

export async function transcribeAudioInput(
  input: AudioInput,
  language: SpeechLanguage,
  onProgress: (message: string) => void
): Promise<Transcript> {
  const audio = decodeAudioInput(asArrayBuffer(input.data));
  const runtime = await loadWhisper(onProgress);
  onProgress("Transcribing locally. Longer recordings may take several minutes…");
  const result = JSON.parse(runtime.transcribe(audio, language)) as {
    error?: string;
    language?: string;
    segments?: Array<{ startMs: number; endMs: number; text: string }>;
  };
  if (result.error) throw new Error("Whisper inference failed: " + result.error);

  const detectedLanguage: "fa" | "en" | "unknown" = result.language === "fa" || result.language === "en" ? result.language : "unknown";
  const segments: TranscriptSegment[] = (result.segments ?? [])
    .map((segment, index) => ({
      id: "segment-" + (index + 1),
      startMs: Math.max(0, segment.startMs),
      endMs: Math.max(segment.startMs + 1, segment.endMs),
      text: segment.text.trim(),
      language: language === "auto" ? (detectedLanguage === "unknown" ? undefined : detectedLanguage) : language
    }))
    .filter((segment) => segment.text.length > 0);

  if (!segments.length) throw new Error("Whisper did not return any speech segments.");
  return { language: language === "auto" ? detectedLanguage : language, segments };
}

export async function readAudioFile(file: UxpFile, onProgress: (message: string) => void): Promise<AudioInput> {
  onProgress("Reading the selected WAV file…");
  const { formats } = require("uxp").storage;
  return {
    data: new Uint8Array(asArrayBuffer(await file.read({ format: formats.binary }))),
    mimeType: "audio/wav",
    fileName: file.name
  };
}

export async function transcribeAudioFile(
  file: UxpFile,
  language: SpeechLanguage,
  onProgress: (message: string) => void
): Promise<Transcript> {
  return transcribeAudioInput(await readAudioFile(file, onProgress), language, onProgress);
}

export async function releaseWhisperRuntime(): Promise<void> {
  const pending = whisperModulePromise;
  if (!pending) return;
  try {
    const runtime = await pending;
    runtime.free();
  } finally {
    whisperModulePromise = undefined;
  }
}
