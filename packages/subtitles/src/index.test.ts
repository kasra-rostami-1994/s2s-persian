import { describe, expect, it } from "vitest";
import { toSrt } from "./index";
import type { Transcript } from "@s2s-persian/core";

describe("toSrt", () => {
  it("serializes Persian and English text with millisecond timestamps", () => {
    const transcript: Transcript = {
      language: "mixed",
      segments: [
        { id: "1", text: "سلام دنیا", startMs: 1250, endMs: 2800, language: "fa" },
        { id: "2", text: "Hello world", startMs: 3000, endMs: 4250, language: "en" }
      ]
    };

    expect(toSrt(transcript)).toBe(
      "1\n00:00:01,250 --> 00:00:02,800\nسلام دنیا\n\n" +
      "2\n00:00:03,000 --> 00:00:04,250\nHello world\n"
    );
  });

  it("normalizes Windows line endings inside subtitle text", () => {
    const transcript: Transcript = {
      language: "fa",
      segments: [{ id: "1", text: "خط اول\r\nخط دوم", startMs: 0, endMs: 1000 }]
    };
    expect(toSrt(transcript)).toContain("خط اول\nخط دوم");
  });

  it("rejects invalid time ranges", () => {
    const transcript: Transcript = {
      language: "en",
      segments: [{ id: "1", text: "Invalid", startMs: 1000, endMs: 1000 }]
    };
    expect(() => toSrt(transcript)).toThrow(/invalid time range/i);
  });
});
