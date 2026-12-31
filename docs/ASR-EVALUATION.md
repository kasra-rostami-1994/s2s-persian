# ASR Evaluation Plan

## First candidate: TinyASR

TinyASR, previously explored in the separate Voice-to-Data Lab, is the first candidate for the local speech-recognition adapter. S2S Persian must remain independent of that application: reuse only verified model/runtime components behind the provider contract.

No performance or accuracy result from the Voice-to-Data Lab is treated as a validated Premiere UXP benchmark.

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
- Runtime stability inside Premiere UXP

### Runtime gates

1. Run the candidate in a normal browser environment to establish a baseline.
2. Run the same model and audio in Premiere UXP.
3. Confirm the plugin can load the model from an appropriate local storage location without network access.
4. Confirm the model does not freeze the panel; move long-running inference off the UI thread if the UXP runtime supports a safe worker strategy.
5. If UXP restrictions block the candidate, document the exact limitation before considering a companion local process or opt-in cloud route.

### Acceptance gates for the first PoC

- Fully offline inference after the model is installed.
- Persian and English output is editable and usable as a draft.
- Timestamps are monotonic and within the audio duration.
- No audio leaves the machine.
- A short sample completes without crashing or exhausting the host application's memory.

## Licensing

Before distributing model weights, runtime binaries, or copied source, verify the upstream repository's license and any separate model-weight terms. Keep third-party notices and attribution with the packaged build.
