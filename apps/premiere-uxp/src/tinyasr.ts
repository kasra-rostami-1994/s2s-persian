import type { AudioInput, SpeechLanguage, Transcript, TranscriptSegment } from "@s2s-persian/core";
import { gunzipSync } from "fflate";
import { decodeAudioInput } from "./audio.js";

declare const require: (id: string) => any;

type TinyAsrExports = {
  memory: WebAssembly.Memory;
  tinyasr_alloc(size: number): number;
  tinyasr_dealloc(pointer: number, size: number): void;
  tinyasr_load(asr: number, asrLength: number, vad: number, vadLength: number, error: number, errorLength: number): number;
  tinyasr_free(models: number): void;
  tinyasr_file_new(models: number, language: number, beam: number, error: number, errorLength: number): number;
  tinyasr_file_push(file: number, audio: number, length: number): void;
  tinyasr_file_finish(file: number): void;
  tinyasr_file_next(file: number): number;
  tinyasr_file_position(file: number): number;
  tinyasr_file_lang(file: number): number;
  tinyasr_file_free(file: number): void;
  tinylid_alloc(size: number): number;
  tinylid_dealloc(pointer: number, size: number): void;
  tinylid_load(model: number, length: number): number;
  tinylid_free(model: number): void;
  tinylid_set_vad(model: number, vad: number, length: number): number;
  tinylid_detect(model: number, audio: number, length: number, candidates: number, language: number, languageLength: number, probability: number): number;
};

type UxpFile = {
  read: (options?: { format?: unknown }) => Promise<ArrayBuffer | Uint8Array>;
  delete: () => Promise<void>;
};

const UPSTREAM_REVISION = "c2e03f26442ab2e4b9e14c3919a85eede2f86d84";
const TINYASR_BEAM_WIDTH = 4;
const RAW_BASE = `https://raw.githubusercontent.com/dkaraush/tinyasr/${UPSTREAM_REVISION}/models/`;
const ASSETS = {
  fa: { file: "fa.tzf.gz", sha1: "548616f1c77cf1bc24e23b851b1d4f83310f2871", size: "about 36 MiB" },
  en: { file: "en-ru-uk.tzf.gz", sha1: "b3c9fc7d8f0270eaeae847dfb85d43e81450308f", size: "about 32 MiB" },
  vad: { file: "silero_vad.onnx.gz", sha1: "a7c248644718ed29544de783889463a292995045" },
  lid: { file: "tinylid.bin.gz", sha1: "80dfd7679551ab9c2e8e4319e77810aeadea3dd8" }
} as const;
const WASM_SHA1 = "6c9551ff018670cd817e98622a7c37583d1b3834";
const WASM_URL = "./dist/tinyasr.wasm";

let runtimePromise: Promise<TinyAsrExports> | undefined;
let vadPromise: Promise<Uint8Array> | undefined;
let lidPromise: Promise<number> | undefined;
let loadedLidModel = 0;
const loadedModels = new Map<"fa" | "en", number>();

// UXP does not expose the standard TextEncoder/TextDecoder in every supported host runtime.
export function encodeUtf8(value: string): Uint8Array {
  const encoded = encodeURIComponent(value);
  const bytes: number[] = [];
  for (let index = 0; index < encoded.length; index += 1) {
    if (encoded[index] === "%") {
      bytes.push(Number.parseInt(encoded.slice(index + 1, index + 3), 16));
      index += 2;
    } else {
      bytes.push(encoded.charCodeAt(index));
    }
  }
  return Uint8Array.from(bytes);
}
export function decodeUtf8(bytes: Uint8Array): string {
  let encoded = "";
  for (const byte of bytes) encoded += `%${byte.toString(16).padStart(2, "0")}`;
  try { return decodeURIComponent(encoded); }
  catch { return Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""); }
}

function asBytes(value: ArrayBuffer | Uint8Array): Uint8Array {
  return value instanceof Uint8Array ? value : new Uint8Array(value);
}

function gitBlobSha1(bytes: Uint8Array): Promise<string> {
  const header = encodeUtf8(`blob ${bytes.byteLength}\0`);
  const payload = new Uint8Array(header.length + bytes.length);
  payload.set(header, 0);
  payload.set(bytes, header.length);
  return crypto.subtle.digest("SHA-1", payload).then((digest) =>
    Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
  );
}

function readCString(exports: TinyAsrExports, pointer: number): string {
  if (!pointer) return "";
  const bytes = new Uint8Array(exports.memory.buffer);
  let end = pointer;
  while (end < bytes.length && bytes[end] !== 0) end += 1;
  return decodeUtf8(bytes.subarray(pointer, end));
}

function writeBytes(exports: TinyAsrExports, bytes: Uint8Array): number {
  const pointer = exports.tinyasr_alloc(bytes.length);
  if (!pointer) throw new Error("TinyASR could not allocate memory for model/audio data.");
  new Uint8Array(exports.memory.buffer, pointer, bytes.length).set(bytes);
  return pointer;
}

function writeCString(exports: TinyAsrExports, value: string): { pointer: number; length: number } {
  const bytes = encodeUtf8(value + "\0");
  return { pointer: writeBytes(exports, bytes), length: bytes.length };
}

async function loadRuntime(onProgress: (message: string) => void): Promise<TinyAsrExports> {
  if (runtimePromise) return runtimePromise;
  runtimePromise = (async () => {
    onProgress("Loading the TinyASR WebAssembly engine…");
    const response = await fetch(WASM_URL);
    if (!response.ok) throw new Error(`TinyASR runtime download failed (HTTP ${response.status}).`);
    const wasm = new Uint8Array(await response.arrayBuffer());
    if (await gitBlobSha1(wasm) !== WASM_SHA1) throw new Error("TinyASR runtime integrity verification failed.");
    const result = await WebAssembly.instantiate(wasm, {
      env: { now: () => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000 }
    });
    const exports = result.instance.exports as unknown as TinyAsrExports;
    if (!exports.memory || typeof exports.tinyasr_load !== "function" || typeof exports.tinylid_detect !== "function") {
      throw new Error("The bundled TinyASR runtime is incompatible with this plugin build.");
    }
    return exports;
  })().catch((error) => {
    runtimePromise = undefined;
    throw error;
  });
  return runtimePromise;
}

async function loadCompressedAsset(
  key: keyof typeof ASSETS,
  onProgress: (message: string) => void
): Promise<Uint8Array> {
  const asset = ASSETS[key];
  const cacheName = `s2s-tinyasr-${asset.file}`;
  const { localFileSystem, formats } = require("uxp").storage;
  const folder = await localFileSystem.getDataFolder();
  let cached: UxpFile | undefined;
  try {
    cached = await folder.getEntry(cacheName) as UxpFile;
    const bytes = asBytes(await cached.read({ format: formats.binary }));
    if (await gitBlobSha1(bytes) === asset.sha1) return bytes;
    await cached.delete();
  } catch {
    cached = undefined;
  }

  onProgress(`Downloading TinyASR asset: ${asset.file}…`);
  const response = await fetch(RAW_BASE + asset.file);
  if (!response.ok) throw new Error(`TinyASR asset download failed (HTTP ${response.status}): ${asset.file}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (await gitBlobSha1(bytes) !== asset.sha1) {
    throw new Error(`TinyASR asset integrity verification failed: ${asset.file}`);
  }
  const file = await folder.createFile(cacheName, { overwrite: true });
  await file.write(bytes, { format: formats.binary });
  return bytes;
}

async function loadVad(onProgress: (message: string) => void): Promise<Uint8Array> {
  if (!vadPromise) {
    vadPromise = loadCompressedAsset("vad", onProgress).then((compressed) => gunzipSync(compressed));
  }
  return vadPromise;
}

async function loadTinyModel(language: "fa" | "en", onProgress: (message: string) => void): Promise<number> {
  const existing = loadedModels.get(language);
  if (existing) return existing;
  const exports = await loadRuntime(onProgress);
  const [compressed, vad] = await Promise.all([
    loadCompressedAsset(language, onProgress),
    loadVad(onProgress)
  ]);
  onProgress(`Preparing the TinyASR ${language === "fa" ? "Persian" : "English"} model (${ASSETS[language].size})…`);
  const modelBytes = gunzipSync(compressed);
  const modelPointer = writeBytes(exports, modelBytes);
  const vadPointer = writeBytes(exports, vad);
  const errorPointer = exports.tinyasr_alloc(512);
  let model = 0;
  try {
    new Uint8Array(exports.memory.buffer, errorPointer, 512).fill(0);
    model = exports.tinyasr_load(modelPointer, modelBytes.length, vadPointer, vad.length, errorPointer, 512);
    if (!model) throw new Error(readCString(exports, errorPointer) || "TinyASR could not load its model.");
  } finally {
    exports.tinyasr_dealloc(modelPointer, modelBytes.length);
    exports.tinyasr_dealloc(vadPointer, vad.length);
    exports.tinyasr_dealloc(errorPointer, 512);
  }
  loadedModels.set(language, model);
  return model;
}

async function detectLanguage(audio: Float32Array, onProgress: (message: string) => void): Promise<"fa" | "en"> {
  const exports = await loadRuntime(onProgress);
  if (!lidPromise) {
    lidPromise = (async () => {
      const [compressed, vad] = await Promise.all([
        loadCompressedAsset("lid", onProgress),
        loadVad(onProgress)
      ]);
      const modelBytes = gunzipSync(compressed);
      const modelPointer = exports.tinylid_alloc(modelBytes.length);
      new Uint8Array(exports.memory.buffer, modelPointer, modelBytes.length).set(modelBytes);
      const model = exports.tinylid_load(modelPointer, modelBytes.length);
      exports.tinylid_dealloc(modelPointer, modelBytes.length);
      if (!model) throw new Error("TinyASR language detector could not be initialized.");
      const vadPointer = exports.tinylid_alloc(vad.length);
      new Uint8Array(exports.memory.buffer, vadPointer, vad.length).set(vad);
      const vadResult = exports.tinylid_set_vad(model, vadPointer, vad.length);
      exports.tinylid_dealloc(vadPointer, vad.length);
      if (vadResult !== 0) {
        exports.tinylid_free(model);
        throw new Error("TinyASR language detector could not initialize voice activity detection.");
      }
      loadedLidModel = model;
      return model;
    })().catch((error) => {
      lidPromise = undefined;
      throw error;
    });
  }
  const model = await lidPromise;
  const audioPointer = exports.tinylid_alloc(audio.length * 4);
  const candidate = exports.tinylid_alloc(6);
  const languagePointer = exports.tinylid_alloc(32);
  const probabilityPointer = exports.tinylid_alloc(4);
  try {
    new Float32Array(exports.memory.buffer, audioPointer, audio.length).set(audio);
    new Uint8Array(exports.memory.buffer, candidate, 6).set(encodeUtf8("fa,en\0"));
    new Uint8Array(exports.memory.buffer, languagePointer, 32).fill(0);
    const status = exports.tinylid_detect(model, audioPointer, audio.length, candidate, languagePointer, 32, probabilityPointer);
    if (status !== 1) throw new Error("TinyASR could not detect the spoken language. Choose Persian or English manually.");
    const detected = readCString(exports, languagePointer).toLowerCase();
    const probability = new DataView(exports.memory.buffer).getFloat32(probabilityPointer, true);
    if (probability < 0.2 || (detected !== "fa" && detected !== "en")) {
      throw new Error("Language detection is uncertain. Choose Persian or English manually for this recording.");
    }
    return detected;
  } finally {
    exports.tinylid_dealloc(audioPointer, audio.length * 4);
    exports.tinylid_dealloc(candidate, 6);
    exports.tinylid_dealloc(languagePointer, 32);
    exports.tinylid_dealloc(probabilityPointer, 4);
  }
}

type TinyWord = { text: string; start: number; end: number; join?: boolean };

export function groupTinyAsrWords(words: TinyWord[], language: "fa" | "en"): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  let current: TinyWord[] = [];
  const flush = () => {
    if (!current.length) return;
    const firstWord = current[0];
    const lastWord = current[current.length - 1];
    if (!firstWord || !lastWord) return;
    const text = current.map((word, index) => (index && !word.join ? " " : "") + word.text).join("").trim();
    const startMs = Math.max(0, Math.round(firstWord.start * 1000));
    const endMs = Math.max(startMs + 1, Math.round(lastWord.end * 1000));
    if (text) segments.push({ id: `tinyasr-${segments.length + 1}`, text, startMs, endMs, language });
    current = [];
  };
  for (const word of words) {
    if (!word.text || !Number.isFinite(word.start) || !Number.isFinite(word.end)) continue;
    current.push(word);
    const firstWord = current[0];
    const lastWord = current[current.length - 1];
    if (!firstWord || !lastWord) continue;
    const duration = lastWord.end - firstWord.start;
    if (/[.!?؟؛。…]$/.test(word.text) || duration >= 5.5 || current.length >= 10) flush();
  }
  flush();
  return segments;
}

export async function transcribeTinyAsr(
  input: AudioInput,
  language: SpeechLanguage,
  onProgress: (message: string) => void
): Promise<Transcript> {
  const audio = decodeAudioInput(input.data.buffer.slice(input.data.byteOffset, input.data.byteOffset + input.data.byteLength) as ArrayBuffer);
  if (!audio.length) throw new Error("The selected audio contains no samples.");
  const exports = await loadRuntime(onProgress);
  const selectedLanguage = language === "auto" ? await detectLanguage(audio, onProgress) : language;
  const model = await loadTinyModel(selectedLanguage, onProgress);
  const languageCString = writeCString(exports, selectedLanguage);
  const errorPointer = exports.tinyasr_alloc(512);
  let file = 0;
  const words: TinyWord[] = [];
  const drain = () => {
    for (let pointer = exports.tinyasr_file_next(file); pointer; pointer = exports.tinyasr_file_next(file)) {
      const result = JSON.parse(readCString(exports, pointer)) as TinyWord[];
      words.push(...result);
    }
  };
  try {
    new Uint8Array(exports.memory.buffer, errorPointer, 512).fill(0);
    file = exports.tinyasr_file_new(model, languageCString.pointer, TINYASR_BEAM_WIDTH, errorPointer, 512);
    if (!file) throw new Error(readCString(exports, errorPointer) || "TinyASR could not start transcription.");
    const chunkSize = 80_000;
    for (let offset = 0; offset < audio.length; offset += chunkSize) {
      const chunk = audio.subarray(offset, Math.min(offset + chunkSize, audio.length));
      const pointer = exports.tinyasr_alloc(chunk.length * 4);
      new Float32Array(exports.memory.buffer, pointer, chunk.length).set(chunk);
      try {
        exports.tinyasr_file_push(file, pointer, chunk.length);
      } finally {
        exports.tinyasr_dealloc(pointer, chunk.length * 4);
      }
      drain();
      const progress = Math.min(100, Math.round((exports.tinyasr_file_position(file) / (audio.length / 16000)) * 100));
      onProgress(`TinyASR is transcribing locally… ${progress}%`);
    }
    exports.tinyasr_file_finish(file);
    drain();
    const segments = groupTinyAsrWords(words, selectedLanguage);
    if (!segments.length) throw new Error("TinyASR did not return any speech segments.");
    return { language: selectedLanguage, segments };
  } finally {
    if (file) exports.tinyasr_file_free(file);
    exports.tinyasr_dealloc(languageCString.pointer, languageCString.length);
    exports.tinyasr_dealloc(errorPointer, 512);
  }
}

export async function releaseTinyAsrRuntime(): Promise<void> {
  const pending = runtimePromise;
  if (!pending) return;
  try {
    const exports = await pending;
    for (const model of loadedModels.values()) exports.tinyasr_free(model);
    loadedModels.clear();
    if (loadedLidModel) exports.tinylid_free(loadedLidModel);
  } finally {
    loadedLidModel = 0;
    lidPromise = undefined;
    vadPromise = undefined;
    runtimePromise = undefined;
  }
}
