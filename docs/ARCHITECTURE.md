# Architecture

## Active product target

The first supported product build targets Adobe Premiere Pro 2026 (26.0+) through UXP Manifest v5. The legacy CEP adapter remains in the repository as historical work, but it is excluded from the active pnpm workspace and is not part of the current build.

    apps/
      premiere-uxp/
        engine/          whisper.cpp C++/Emscripten binding and CMake build
        src/
          asr.ts         WAV decoding, model cache, local inference adapter
          main.ts        UXP panel, transcript editor, SRT export
          updater.ts     GitHub Release check, digest validation, CCX handoff
    packages/
      core/              Host-neutral transcript and ASR contracts
      subtitles/         UTF-8 SRT serialization and validation

## Local ASR engine

- Engine: whisper.cpp compiled to single-threaded WebAssembly with SIMD.
- Model: multilingual Whisper base in GGML format.
- Model source: ggerganov/whisper.cpp on Hugging Face.
- First use downloads the model once, verifies its published SHA-256, and caches it in UXP's persistent data folder.
- The model bytes are copied into the WebAssembly virtual filesystem before context initialization.
- Audio input in the first slice is WAV PCM 16-bit or IEEE float32, mono/stereo. It is mixed to mono and resampled to 16 kHz.
- The first implementation caps each file at 10 minutes to bound memory use.
- Whisper returns timestamped segments; shared core types validate and normalize the result.
- Audio never leaves the local device. Network downloads are limited to model assets and plugin updates.

## Data flow

1. User either selects a WAV file through the UXP file picker or chooses to transcribe the active Premiere sequence.
2. For sequence mode, EncoderManager renders the full active sequence to a temporary WAV using the user-selected audio-only .epr preset. UXP reads the resulting file as binary data.
3. The WAV decoder validates the container, sample format, channels, and duration.
4. Audio is downmixed and resampled to 16 kHz mono.
5. The local Whisper.cpp WASM runtime loads the verified multilingual model from plugin storage.
6. Whisper produces timestamped segments for the selected language mode.
7. The panel renders editable segment text while preserving timing.
8. The shared subtitle package serializes the reviewed transcript as UTF-8 SRT.
9. The user chooses the output path with the UXP save picker.

## Update architecture

- The panel checks the GitHub Releases latest stable endpoint.
- Release assets must include S2S-Persian.ccx and GitHub's SHA-256 asset digest.
- The panel downloads the package, verifies the digest, and writes it to UXP temporary storage.
- The UXP shell API opens the verified CCX file. Creative Cloud Desktop owns the actual install and asks the user to confirm.
- UXP does not expose a supported API for silently replacing the currently running plugin. The flow automates check, download, verification, and installer launch, but not Adobe's final confirmation/reload step.
- The release workflow is tag-triggered. No release is created automatically by ordinary pushes to foundation.

## Boundaries and known gaps

- Shared core and subtitle packages must not import Adobe UXP or Premiere DOM types.
- Full active-sequence audio rendering is implemented through Premiere's EncoderManager and a user-selected audio-only .epr preset. Selected-clip-only rendering and native caption-track insertion remain future milestones.
- The first audio decoder is intentionally narrow; do not advertise support for MP3, AAC, M4A, or video until a local decoder path has been tested in UXP.
- Single-threaded WASM avoids requiring cross-origin isolation and SharedArrayBuffer. It can be slower than a multithreaded browser build.
- Model size and memory requirements are substantial. The base model is a first quality/performance tradeoff, not a final Persian accuracy claim.
- No cloud ASR provider is enabled.
- After Effects is out of scope for this Premiere 2026 milestone.

## Security

- Request only UXP file picker access.
- Network domains are explicitly allow-listed for GitHub releases and the Hugging Face model source.
- Model and installer artifacts are checked before use.
- Do not bundle user audio, transcripts, access tokens, or model weights in Git.
