# ASR Evaluation Plan

## Active engines: TinyASR and whisper.cpp

The Premiere Pro 2026 UXP panel includes two local recognition engines: TinyASR (separate Persian and English model assets) and whisper.cpp WebAssembly (multilingual Base). Users can run either engine independently or run a sequential comparison on the same audio. Results are kept separate so the user can review, edit, and export the preferred transcript.

The comparison UI reports per-engine processing time and segment count. These are runtime observations, not accuracy scores. No engine is declared more accurate until both are evaluated against the same reference transcripts.

## Benchmark protocol

Use the same permission-cleared audio corpus and identical model files/settings for every runtime comparison.

### Test corpus

- Short clean Persian speech
- Persian speech with background noise
- English speech
- Mixed Persian/English speech, including product names and technical terms
- Different speaker rates and accents
- Clips with silence and overlapping speech

Keep reference transcripts private where needed and do not commit personal recordings.

### Metrics

- Persian and English WER/CER
- Timestamp boundary error (median and 95th percentile)
- Cold-start/model-load time
- Real-time factor (inference duration divided by audio duration)
- Peak memory and sustained memory
- CPU utilization and thermal behavior where measurable
- Cancellation and recovery behavior
- Runtime stability and UI responsiveness inside Premiere UXP

## Runtime gates

1. Run the pinned candidate in a normal browser environment to establish a baseline.
2. Run the same model and audio in Premiere UXP 26.0+.
3. Confirm the plugin can load the model from persistent local storage without network access after the first download.
4. Measure whether synchronous single-threaded inference blocks the panel. Move long-running inference off the UI thread if the UXP runtime supports a safe worker strategy.
5. If UXP restrictions block the candidate, document the exact limitation before considering a companion local process or opt-in cloud route.

## Acceptance gates for the first stable release

- Fully offline inference after the model is installed.
- Persian and English output is editable and usable as a draft.
- Timestamps are monotonic and within the audio duration.
- No audio leaves the machine.
- A short sample completes without crashing or exhausting host memory.
- Persian text direction, punctuation, and ZWNJ remain intact through editing and SRT export.
- A representative set of real recordings is benchmarked; no unverified accuracy claims.

## Licensing

Before distributing model weights, runtime binaries, or copied source, verify the upstream repository's license and any separate model-weight terms. Keep third-party notices and attribution with the packaged build.


## Additional engine candidates

The current implementation includes TinyASR (Persian `fa.tzf` and English `en-ru-uk.tzf`) and whisper.cpp multilingual Base. They must be evaluated on the same locally recorded or properly licensed Persian, English, and code-switched clips. Report WER/CER, timing deviation, processing time, peak memory, model download size, and failure cases separately. Upstream benchmark figures are not S2S benchmark results. Do not declare a winner until the same reference corpus has been processed by both engines.
