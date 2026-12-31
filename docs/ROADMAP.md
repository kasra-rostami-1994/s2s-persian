# Roadmap

## Milestone 0 — Premiere 2026 foundation

- [x] Create the public repository and shared transcript/SRT contracts.
- [x] Set Premiere Pro 2026 (26.0+) as the only active host target.
- [x] Create the Premiere UXP panel and local file picker.
- [x] Add a pinned whisper.cpp WebAssembly build definition.
- [x] Add a local multilingual Whisper base model loader with checksum validation and persistent caching.
- [x] Add WAV PCM 8/16/24/32-bit and float32/64 decoding, mono downmix, and 16 kHz resampling.
- [x] Connect timestamped Whisper segments to the shared transcript types.
- [x] Add editable transcript segments and UTF-8 SRT export.\n- [x] Add SRT save/import into the active Premiere Project panel for native caption placement.\n- [x] Add Premiere 27.0+ MOGRT insertion with per-segment editable Source Text and duration.
- [x] Add full active-sequence audio rendering through Premiere EncoderManager and a user-selected audio-only WAV preset.
- [x] Add GitHub Release update checking, SHA-256 verification, and CCX installer handoff.
- [x] Add CI build and tag-triggered CCX release packaging workflows.
- [ ] Complete CI validation of the latest 0.4.0 Emscripten build, UXP bundle, and new WAV regression tests.
- [ ] Load and run the plugin inside Premiere Pro 2026 on the user's machine.
- [ ] Validate Persian RTL, ZWNJ, punctuation, and mixed Persian/English text in the actual UXP panel.
- [ ] Benchmark Whisper base against a permission-cleared Persian/English evaluation set.
- [ ] Test long-form audio and memory use on real editing workstations.

## Milestone 1 — Robust file transcription

- [ ] Add download progress, pause/cancel, retry, and cache repair for the model.
- [ ] Add chunked transcription for recordings longer than 10 minutes.
- [ ] Add support for MP3, AAC, M4A, and common video sources using a UXP-compatible local decoder.
- [ ] Compare Whisper base with Whisper small and other multilingual candidates for Persian accuracy.
- [ ] Add word-level timestamps and optional punctuation/normalization controls.
- [ ] Add proper RTL editing, ZWNJ-safe operations, and bilingual panel localization.
- [ ] Add transcript autosave and crash recovery.

## Milestone 2 — Premiere timeline workflow

- [x] Read the active sequence through Premiere UXP APIs.
- [x] Render the full active sequence to a temporary WAV through EncoderManager and an audio-only export preset.
- [ ] Add selected-clip-only rendering without requiring a full sequence export.
- [ ] Directly create CaptionTrack items through UXP (not exposed by the documented 26.x API; current workflow imports SRT into the Project panel).
- [ ] Preserve sequence frame rate, start offset, and caption timing.
- [ ] Add undo-safe operations and project-safe recovery.
- [ ] Test on representative 23.976, 24, 25, 29.97, and 30 fps projects.

## Milestone 3 — Updates and distribution

- [x] Implement in-panel release check and verified CCX download.
- [x] Implement tag-triggered release packaging workflow.
- [ ] Validate the generated CCX archive by installing it with Creative Cloud Desktop and Premiere Pro 2026.
- [ ] Publish the first stable release after Premiere runtime testing and user approval.
- [ ] Confirm Creative Cloud Desktop installation and update behavior on Windows and macOS.
- [ ] Add update rollback/recovery guidance.
- [ ] Select and add a project license before public distributable release.

## Milestone 4 — Other Adobe hosts

- [ ] Revisit Premiere 2024–2025 support only if needed; reactivate CEP or another supported adapter then.
- [ ] Verify stable After Effects UXP availability and required APIs.
- [ ] Implement an AE-specific adapter only after the Premiere workflow is stable.

## Working rules

Work in small, reviewable commits on foundation. Do not merge to main, publish a release, or distribute a production installer without explicit approval.
