export type SpeechLanguage = "fa" | "en" | "auto";

export interface TranscriptSegment {
  id: string;
  text: string;
  startMs: number;
  endMs: number;
  language?: Exclude<SpeechLanguage, "auto">;
  confidence?: number;
}

export interface Transcript {
  language: Exclude<SpeechLanguage, "auto"> | "mixed" | "unknown";
  segments: TranscriptSegment[];
}

export interface AudioInput {
  data: Uint8Array;
  mimeType: string;
  fileName?: string;
  sampleRate?: number;
  channels?: number;
}

export interface TranscriptionOptions {
  language: SpeechLanguage;
  signal?: AbortSignal;
  onProgress?: (progress: { fraction: number; message?: string }) => void;
}

export interface ASRProvider {
  readonly id: string;
  readonly mode: "local" | "cloud";
  transcribe(input: AudioInput, options: TranscriptionOptions): Promise<Transcript>;
}

export function validateTranscript(transcript: Transcript): void {
  if (!Array.isArray(transcript.segments)) {
    throw new TypeError("Transcript segments must be an array.");
  }

  let previousStart = -1;
  for (const [index, segment] of transcript.segments.entries()) {
    if (!segment.id.trim()) {
      throw new TypeError(`Segment ${index + 1} must have an id.`);
    }
    if (!Number.isFinite(segment.startMs) || !Number.isFinite(segment.endMs)) {
      throw new TypeError(`Segment ${index + 1} has a non-finite timestamp.`);
    }
    if (segment.startMs < 0 || segment.endMs <= segment.startMs) {
      throw new RangeError(`Segment ${index + 1} has an invalid time range.`);
    }
    if (segment.startMs < previousStart) {
      throw new RangeError("Transcript segments must be ordered by start time.");
    }
    previousStart = segment.startMs;
  }
}
