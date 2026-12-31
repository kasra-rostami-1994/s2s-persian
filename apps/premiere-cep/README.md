# Premiere Pro CEP Compatibility Adapter

This adapter is planned for Premiere Pro 2024 (24.x) through Premiere Pro 25.5.x.

It exists to provide the product's minimum-version compatibility target while the modern UXP adapter serves Premiere Pro 25.6 and later.

## Architecture rules

- Reuse `@s2s-persian/core`, `@s2s-persian/subtitles`, and all future host-neutral audio/ASR packages.
- Keep CEP and ExtendScript calls inside this adapter.
- Do not duplicate transcription, Persian/English text handling, transcript editing, or SRT generation here.
- Keep the CEP build isolated from the UXP build and its manifest.
- Use a narrowly scoped file-selection workflow; do not add background upload or network access.

## Compatibility status

This folder currently documents the adapter boundary; it is not yet an installable CEP extension. The implementation and a Windows/macOS Premiere 2024–25.5 test matrix are still required.

CEP is a legacy bridge. New development for Premiere 25.6+ belongs in the UXP adapter.
