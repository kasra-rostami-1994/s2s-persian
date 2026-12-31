# Roadmap

## Milestone 0 — Technical feasibility

- [x] Create independent public repository.
- [x] Confirm Premiere UXP and After Effects UXP documentation paths.
- [ ] Validate a minimal panel in the user's installed Premiere version.
- [ ] Confirm UXP Developer Tool setup and package loading.
- [ ] Test file picker and save picker with a short WAV sample.
- [ ] Benchmark local WASM inference candidates in the actual UXP runtime.
- [ ] Verify Persian RTL, ZWNJ, and mixed-script rendering.

## Milestone 1 — Premiere local transcription PoC

- [ ] Select a local audio file in the panel.
- [ ] Decode/resample supported audio to the ASR input format.
- [ ] Run a replaceable local ASR provider.
- [ ] Return timestamped Persian/English segments.
- [ ] Edit segment text and timing.
- [ ] Export valid UTF-8 SRT.
- [ ] Test in Premiere Pro on Windows and macOS where available.

## Milestone 2 — Premiere workflow

- [ ] Read selected clip/sequence context through supported Premiere APIs.
- [ ] Investigate native caption-track creation and import APIs.
- [ ] Add captions to the active sequence with undo-safe host operations.
- [ ] Add transcript persistence and project-safe recovery.

## Milestone 3 — After Effects

- [ ] Verify stable UXP availability and minimum supported version.
- [ ] Implement an AE-specific host adapter.
- [ ] Create text layers from shared transcript segments.
- [ ] Add basic timing and kinetic typography presets.

## Milestone 4 — Quality and distribution

- [ ] Persian/English evaluation set with permission-cleared audio.
- [ ] Timestamp accuracy and word error rate benchmarks.
- [ ] Installer/package validation.
- [ ] Privacy documentation and explicit cloud consent UX.
- [ ] Public release and versioning policy.

## Working rules

Work in small, reviewable commits on `foundation` until the first milestone is approved. Do not deploy, publish a release, add paid services, or merge to `main` without explicit approval.
