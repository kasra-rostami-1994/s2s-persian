# Architecture

## Current implementation target

The first executable targets are two Premiere Pro panels: a CEP adapter for Premiere Pro 2024 through 25.5, and a UXP adapter for Premiere Pro 25.6 and later. Both adapters must use the same host-independent TypeScript core. The shared core must not import CEP, ExtendScript, or UXP APIs.

```text
apps/
  premiere-cep/       Legacy Premiere panel for 2024–25.5 (CEP + ExtendScript bridge)
  premiere-uxp/       Modern Premiere panel for 25.6+ (UXP)
  after-effects-uxp/  Later host adapter (UXP beta/stable compatibility tracked separately)
packages/
  core/               Transcript types, ASR provider contracts, language utilities
  subtitles/          SRT and WebVTT serialization
  audio/              Audio input normalization and preprocessing (next phase)
  asr-local/          Local/WASM inference adapter (provider selection pending benchmarks)
  asr-cloud/          Opt-in cloud adapters (not enabled by default)
```

## Boundaries

- `core` owns host-neutral transcript and provider contracts.
- `subtitles` owns deterministic subtitle serialization and validation.
- Adobe adapters may read host project state and create host-native captions/layers, but must not contain ASR implementation details.
- Local ASR is the default provider. Cloud providers are unavailable until the user explicitly opts in for a specific operation.
- Provider interfaces must not expose vendor-specific types to the shared core.
- TinyASR from the separate Voice-to-Data Lab is the first local/WASM candidate to benchmark, not a hard dependency. Verify upstream licensing before bundling or redistributing any model/runtime artifacts.
- No credentials, private media, model weights, or transcripts are committed.

## First milestone data flow

1. User selects an audio file through a UXP file picker.
2. Plugin validates supported media and obtains a user-approved file entry.
3. Audio is decoded/resampled into the model's required format using a tested local path.
4. A local ASR provider returns segments with start/end times.
5. User reviews and edits the transcript.
6. Subtitle serializer creates SRT; the user chooses a destination through a save picker.

## Important feasibility gates

- **Audio decode:** UXP browser/runtime codec support and memory limits must be measured with real media. Do not assume every compressed format can be decoded consistently.
- **Local inference:** WASM execution, threading, SIMD, model size, memory, and inference speed must be tested in the Premiere UXP runtime before selecting a model.
- **Timeline audio:** Do not assume the Premiere DOM exposes raw PCM buffers. The initial PoC uses an explicitly selected audio file; timeline/sequence extraction is a separate investigation.
- **Persian text:** preserve Unicode, ZWNJ, RTL order, punctuation, and mixed Persian/English text end-to-end.
- **After Effects:** keep a separate host adapter. UXP support is currently in After Effects Beta; stable-release compatibility must be verified before promising a stable AE integration.

## Adobe host strategy

Premiere is the first production host. Maintain two thin adapters: CEP for Premiere Pro 2024 through 25.5, and UXP (Manifest v5) for Premiere Pro 25.6 and later. Keep all transcription, audio normalization, transcript editing, and subtitle serialization in shared packages. After Effects has a UXP API reference and UXP development is available in the After Effects 27.1 Beta; the AE adapter therefore remains gated until stable availability and required API coverage are verified.

## Security and privacy

- Local processing is the default and must work without network permission.
- Do not declare broad network permissions in the Premiere manifest until an opt-in cloud workflow exists.
- Cloud processing must have a clear consent step immediately before upload, explain what is sent, and provide a local-only mode.
- User-selected files should be accessed through UXP's request/picker permission, not unrestricted filesystem access.
