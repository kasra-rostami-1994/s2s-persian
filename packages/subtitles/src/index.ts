import { validateTranscript, type Transcript } from "@s2s-persian/core";

function formatSrtTimestamp(milliseconds: number): string {
  const totalMs = Math.max(0, Math.round(milliseconds));
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const seconds = Math.floor((totalMs % 60_000) / 1_000);
  const millis = totalMs % 1_000;

  return [
    String(hours).padStart(2, "0"),
    String(minutes).padStart(2, "0"),
    String(seconds).padStart(2, "0")
  ].join(":") + "," + String(millis).padStart(3, "0");
}

export function toSrt(transcript: Transcript): string {
  validateTranscript(transcript);

  return transcript.segments
    .map((segment, index) => {
      const text = segment.text.replace(/\r\n?/g, "\n").trim();
      if (!text) {
        throw new TypeError(`Segment ${index + 1} cannot be empty.`);
      }
      return [
        String(index + 1),
        `${formatSrtTimestamp(segment.startMs)} --> ${formatSrtTimestamp(segment.endMs)}`,
        text
      ].join("\n");
    })
    .join("\n\n") + (transcript.segments.length ? "\n" : "");
}
