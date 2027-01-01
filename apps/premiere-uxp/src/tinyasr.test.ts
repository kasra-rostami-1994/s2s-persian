import { describe, expect, it } from "vitest";
import { decodeUtf8, encodeUtf8, groupTinyAsrWords } from "./tinyasr.js";

describe("groupTinyAsrWords", () => {
  it("groups word timestamps into sentence-sized subtitle segments", () => {
    const segments = groupTinyAsrWords([
      { text: "سلام", start: 0.1, end: 0.4 },
      { text: "دنیا.", start: 0.45, end: 0.9 },
      { text: "Hello", start: 1.2, end: 1.5 },
      { text: "world.", start: 1.55, end: 1.9 }
    ], "fa");

    expect(segments).toHaveLength(2);
    expect(segments[0]).toMatchObject({ text: "سلام دنیا.", startMs: 100, endMs: 900, language: "fa" });
    expect(segments[1]).toMatchObject({ text: "Hello world.", startMs: 1200, endMs: 1900, language: "fa" });
  });

  it("respects TinyASR join flags for scripts without inter-word spaces", () => {
    const segments = groupTinyAsrWords([
      { text: "می", start: 0, end: 0.2 },
      { text: "روم.", start: 0.2, end: 0.5, join: true }
    ], "fa");

    expect(segments.at(0)?.text).toBe("میروم.");
  });

  it("returns no subtitle segments for empty or invalid word arrays", () => {
    expect(groupTinyAsrWords([], "en")).toEqual([]);
    expect(groupTinyAsrWords([{ text: "", start: 0, end: 0.1 }], "en")).toEqual([]);
  });
});

describe("UXP-safe UTF-8 helpers", () => {
  it("round-trips Persian, English, emoji, and null terminators without TextEncoder/TextDecoder", () => {
    const value = "سلام Premiere 🎙️\\0";
    expect(decodeUtf8(encodeUtf8(value))).toBe(value);
  });

  it("encodes ASCII and binary null bytes exactly", () => {
    expect(Array.from(encodeUtf8("fa,en\\0"))).toEqual([102, 97, 44, 101, 110, 0]);
  });
});
