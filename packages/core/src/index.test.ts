import { describe, expect, it } from "vitest";
import { validateTranscript, type Transcript } from "./index";

describe("validateTranscript", () => {
  it("accepts ordered Persian and English segments", () => {
    const transcript: Transcript = {
      language: "mixed",
      segments: [
        { id: "fa-1", text: "سلام", startMs: 0, endMs: 800, language: "fa" },
        { id: "en-1", text: "hello", startMs: 900, endMs: 1500, language: "en" }
      ]
    };
    expect(() => validateTranscript(transcript)).not.toThrow();
  });

  it("rejects segments that are out of order", () => {
    const transcript: Transcript = {
      language: "en",
      segments: [
        { id: "later", text: "later", startMs: 1000, endMs: 1500 },
        { id: "earlier", text: "earlier", startMs: 500, endMs: 900 }
      ]
    };
    expect(() => validateTranscript(transcript)).toThrow(/ordered by start time/i);
  });
});
