# Roadmap

## Milestone 0 — Technical feasibility and host compatibility

- [x] Create independent public repository.
- [x] Define shared transcript and subtitle contracts.
- [x] Add a Premiere CEP compatibility panel for the 2024-era host line.
- [x] Add a Premiere UXP panel shell for Premiere 25.6+.
- [x] Add a bilingual CEP caption editor and shared SRT serialization.
- [x] Document source download, build, installation, and current limitations.
- [ ] Validate the CEP panel inside Premiere Pro 2024 on Windows and macOS.
- [ ] Validate the UXP panel inside the user's installed Premiere 2026.
- [ ] Confirm UXP Developer Tool setup and package loading.
- [ ] Test file picker and save picker with a short WAV sample in both host adapters.
- [ ] Benchmark local WASM inference candidates in the actual Premiere runtimes.
- [ ] Verify Persian RTL, ZWNJ, and mixed-script rendering in both panels.

## Milestone 1 — Shared local transcription PoC

- [ ] Decode/resample supported audio to the ASR input format.
- [ ] Run a replaceable local ASR provider (TinyASR remains a candidate pending license and runtime validation).
- [ ] Return timestamped Persian/English segments.
- [ ] Connect the shared transcript editor to both Premiere adapters.
- [ ] Export valid UTF-8 SRT from both adapters.
- [ ] Test end-to-end in Premiere Pro on Windows and macOS where available.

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
- [ ] Installer/package validation across supported host versions.
- [ ] Privacy documentation and explicit cloud consent UX.
- [ ] Public release and versioning policy.

## Working rules

Work in small, reviewable commits on `foundation` until the first milestone is approved. Do not deploy, publish a release, add paid services, or merge to `main` without explicit approval.
