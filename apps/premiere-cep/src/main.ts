import { toSrt } from "@s2s-persian/subtitles";
import type { Transcript, TranscriptSegment } from "@s2s-persian/core";

type CepResult<T> = { err: number; data: T };
type CepFileSystem = {
  showOpenDialog(allowMultiple: boolean, chooseDirectory: boolean, title: string, initialPath?: string, fileTypes?: string[]): CepResult<string[]>;
  showSaveDialog(title: string, initialPath?: string, suggestedName?: string): CepResult<string[]>;
  writeFile(path: string, data: string, encoding?: string): CepResult<unknown>;
};
type CepBridge = { fs: CepFileSystem; encoding?: { UTF8?: string } };
declare global { interface Window { cep?: CepBridge; __adobe_cep__?: { evalScript?: (script: string, callback: (result: string) => void) => void }; } }

type Cue = { id: string; start: number; end: number; text: string };
const $ = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing UI element: ${selector}`);
  return element;
};

const status = $("#status");
const cuesRoot = $("#cues");
let selectedAudio = "";
let cueSequence = 0;
let language: "en" | "fa" = "en";
const copy = {
  en: {
    intro: "Persian and English subtitle workflow for Premiere Pro 2024 and later.",
    audioHeading: "1. Source audio",
    audioHelp: "Choose an audio file. The CEP adapter currently records the selection; local speech recognition is not connected yet.",
    choose: "Choose audio", none: "No audio selected.", transcriptHeading: "2. Subtitle cues",
    add: "+ Add cue", cueHelp: "Edit caption text and time ranges. Times are seconds. This editor can export SRT while ASR integration is under development.",
    exportHeading: "3. Export", exportHelp: "Export the current cues as a UTF-8 SubRip (.srt) file.",
    export: "Export SRT", ready: "Panel ready.", canceled: "Operation canceled.",
    chosen: "Audio selected. Local ASR is not connected yet.", exported: "SRT exported successfully.",
    noCues: "Add at least one non-empty subtitle cue before exporting.",
    invalid: "Check cue text and time ranges. End time must be greater than start time.",
    noCep: "CEP file APIs are unavailable. Open this panel inside Premiere Pro.",
    failed: "Could not complete the operation: "
  },
  fa: {
    intro: "ابزار زیرنویس فارسی و انگلیسی برای Premiere Pro 2024 به بعد.",
    audioHeading: "۱. فایل صوتی", audioHelp: "فایل صوتی را انتخاب کن. فعلاً فقط انتخاب فایل انجام می‌شود و موتور تشخیص گفتار هنوز متصل نشده است.",
    choose: "انتخاب فایل صوتی", none: "هنوز فایلی انتخاب نشده است.", transcriptHeading: "۲. قطعه‌های زیرنویس",
    add: "+ افزودن قطعه", cueHelp: "متن و زمان شروع و پایان را ویرایش کن. زمان‌ها بر حسب ثانیه هستند. تا زمان اتصال موتور تشخیص گفتار، می‌توانی زیرنویس را دستی بسازی و خروجی SRT بگیری.",
    exportHeading: "۳. خروجی", exportHelp: "قطعه‌های فعلی را به‌صورت فایل UTF-8 با فرمت SubRip ذخیره کن.",
    export: "خروجی SRT", ready: "پنل آماده است.", canceled: "عملیات لغو شد.",
    chosen: "فایل صوتی انتخاب شد؛ موتور تشخیص گفتار محلی هنوز متصل نشده است.",
    exported: "فایل SRT با موفقیت ذخیره شد.",
    noCues: "برای خروجی، دست‌کم یک قطعه زیرنویس با متن وارد کن.",
    invalid: "متن یا بازه زمانی را بررسی کن. زمان پایان باید از زمان شروع بیشتر باشد.",
    noCep: "امکانات فایل CEP در دسترس نیست. پنل را داخل Premiere Pro باز کن.",
    failed: "انجام عملیات ناموفق بود: "
  }
};
const t = () => copy[language];
const setStatus = (message: string) => { status.textContent = message; };

function setLanguage(next: "en" | "fa"): void {
  language = next;
  document.documentElement.lang = next;
  document.documentElement.dir = next === "fa" ? "rtl" : "ltr";
  $("#intro").textContent = t().intro;
  $("#audio-heading").textContent = t().audioHeading;
  $("#audio-help").textContent = t().audioHelp;
  $("#choose-audio").textContent = t().choose;
  $("#selected-file").textContent = selectedAudio || t().none;
  $("#transcript-heading").textContent = t().transcriptHeading;
  $("#add-cue").textContent = t().add;
  $("#cue-help").textContent = t().cueHelp;
  $("#export-heading").textContent = t().exportHeading;
  $("#export-help").textContent = t().exportHelp;
  $("#export-srt").textContent = t().export;
  $("#language-toggle").textContent = next === "en" ? "فارسی" : "English";
  setStatus(t().ready);
}
function cepFs(): CepFileSystem {
  if (!window.cep?.fs) throw new Error(t().noCep);
  return window.cep.fs;
}
function addCue(cue: Partial<Cue> = {}): void {
  const id = cue.id || `cue-${++cueSequence}`;
  const row = document.createElement("div");
  row.className = "cue";
  row.dataset.cueId = id;
  const start = document.createElement("input");
  start.type = "number"; start.min = "0"; start.step = "0.01"; start.value = String(cue.start ?? 0);
  start.setAttribute("aria-label", "Start time in seconds");
  const end = document.createElement("input");
  end.type = "number"; end.min = "0.01"; end.step = "0.01"; end.value = String(cue.end ?? 2);
  end.setAttribute("aria-label", "End time in seconds");
  const text = document.createElement("textarea");
  text.value = cue.text ?? ""; text.placeholder = language === "fa" ? "متن زیرنویس" : "Caption text";
  text.setAttribute("aria-label", "Caption text");
  const remove = document.createElement("button");
  remove.type = "button"; remove.className = "remove"; remove.textContent = "×";
  remove.setAttribute("aria-label", "Remove cue");
  remove.addEventListener("click", () => row.remove());
  row.append(start, end, text, remove);
  cuesRoot.append(row);
}
function collectTranscript(): Transcript {
  const rows = [...cuesRoot.querySelectorAll<HTMLElement>(".cue")];
  const segments: TranscriptSegment[] = rows.map((row, index) => {
    const fields = row.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
    const startSeconds = Number(fields[0]?.value);
    const endSeconds = Number(fields[1]?.value);
    const text = fields[2]?.value.trim() ?? "";
    if (!text || !Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || startSeconds < 0 || endSeconds <= startSeconds) {
      throw new Error(t().invalid);
    }
    return { id: row.dataset.cueId || String(index + 1), text, startMs: Math.round(startSeconds * 1000), endMs: Math.round(endSeconds * 1000), language: "fa" };
  });
  if (!segments.length) throw new Error(t().noCues);
  segments.sort((a, b) => a.startMs - b.startMs);
  return { language: "mixed", segments };
}
function chooseAudio(): void {
  try {
    const result = cepFs().showOpenDialog(false, false, language === "fa" ? "انتخاب فایل صوتی" : "Choose audio", "", ["wav", "mp3", "m4a", "aac", "mp4"]);
    if (result.err !== 0 || !result.data?.[0]) { setStatus(t().canceled); return; }
    selectedAudio = result.data[0];
    $("#selected-file").textContent = selectedAudio.split(/[\\/]/).pop() || selectedAudio;
    setStatus(t().chosen);
  } catch (error) { setStatus(t().failed + (error instanceof Error ? error.message : String(error))); }
}
function exportSrt(): void {
  try {
    const transcript = collectTranscript();
    const srt = toSrt(transcript);
    const destination = cepFs().showSaveDialog(language === "fa" ? "ذخیره زیرنویس" : "Save subtitles", "", "subtitles.srt");
    if (destination.err !== 0 || !destination.data?.[0]) { setStatus(t().canceled); return; }
    const result = cepFs().writeFile(destination.data[0], srt, window.cep?.encoding?.UTF8);
    if (result.err !== 0) throw new Error(`CEP filesystem error: ${result.err}`);
    setStatus(t().exported);
  } catch (error) {
    setStatus(t().failed + (error instanceof Error ? error.message : String(error)));
  }
}
$("#choose-audio").addEventListener("click", chooseAudio);
$("#add-cue").addEventListener("click", () => addCue());
$("#export-srt").addEventListener("click", exportSrt);
$("#language-toggle").addEventListener("click", () => setLanguage(language === "en" ? "fa" : "en"));
addCue();
setLanguage("en");
if (window.__adobe_cep__?.evalScript) {
  window.__adobe_cep__.evalScript("s2sGetHostInfo()", (result) => {
    try {
      const host = JSON.parse(result) as { version?: string };
      setStatus(`Premiere Pro ${host.version || "unknown"} · CEP · ${t().ready}`);
    } catch { /* Host metadata is optional; panel remains usable. */ }
  });
}
