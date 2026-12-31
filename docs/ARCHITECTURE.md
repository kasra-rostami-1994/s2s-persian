# Architecture

## Active product target

The active product build targets Adobe Premiere Pro 2026 (26.0+) through UXP Manifest v5. The legacy CEP adapter remains historical work and is excluded from the active pnpm workspace.

    apps/
      premiere-uxp/
        engine/          whisper.cpp C++/Emscripten binding and CMake build
        src/
          asr.ts         shared WAV decoder and Whisper adapter
          tinyasr.ts     TinyASR C-API/WebAssembly adapter and asset cache
          main.ts        UXP panel, engine selection, comparison, SRT export/import, graphics
          premiere.ts    active-sequence audio export
          updater.ts     GitHub Release check, digest validation, CCX handoff
    packages/
      core/              host-neutral transcript and ASR contracts
      subtitles/         UTF-8 SRT serialization and validation

## ASR providers

Both engines implement the same application-level input/output contract: WAV input is decoded, downmixed, and resampled to 16 kHz mono float audio; providers return timestamped transcript segments with a language code.

### TinyASR

- Upstream: https://github.com/dkaraush/tinyasr
- Pinned upstream revision: `c2e03f26442ab2e4b9e14c3919a85eede2f86d84`.
- The single-threaded WebAssembly runtime is fetched and SHA-1 verified during CI packaging.
- Persian model: `models/fa.tzf.gz` (about 35.8 MiB compressed).
- English model: `models/en-ru-uk.tzf.gz` (about 31.9 MiB compressed; the app exposes English only).
- Shared Silero VAD and Tinylid language-identification assets are fetched on demand.
- Model/runtime assets are downloaded from the pinned upstream Git revision, checked using Git blob SHA-1, decompressed locally, and cached in UXP persistent storage.
- TinyASR recognizes one language per run. Auto mode uses Tinylid to choose Persian or English; if confidence is too low, the user is asked to choose manually.
- The file API emits word timestamps. The adapter uses beam width 4 for the full-context pass and groups the returned words into editable subtitle segments before passing them to the shared editor.

### Whisper

- Engine: whisper.cpp compiled to single-threaded WebAssembly with SIMD.
- Model: multilingual Whisper Base in GGML format (about 142 MiB).
- Model source is pinned to a Hugging Face revision and checked with SHA-256 before caching.
- Audio bytes are copied into the WebAssembly virtual filesystem before context initialization.

### Comparison mode

- Both providers receive the same decoded audio input.
- They run sequentially, not concurrently. The adapter explicitly frees each provider's model/runtime references before starting the next provider.
- Results are kept separately; the user can switch between them, edit the selected result, and export only the active result.
- A failure in one provider does not discard a successful result from the other provider.

## Data flow

1. User selects a WAV file or requests active-sequence transcription.
2. For sequence mode, EncoderManager renders the full active sequence to a temporary WAV using the user's audio-only `.epr` preset.
3. The shared WAV decoder validates the container and sample format, mixes channels to mono, and resamples to 16 kHz.
4. The selected provider loads its verified runtime and model assets from UXP persistent storage, downloading missing assets when necessary.
5. Provider output is normalized to shared transcript segments.
6. The panel renders editable segment text while preserving timing.
7. The subtitle package serializes the selected transcript as UTF-8 SRT.\n8. The SRT can be imported into the active Premiere project bin for placement as a native caption item.\n9. On Premiere 27.0+, a text-editable MOGRT can be duplicated per segment and populated through the MogrtText API.

## Update architecture

- The panel checks the GitHub Releases latest stable endpoint.
- Release assets must include `S2S-Persian.ccx` and GitHub's SHA-256 asset digest.
- The panel downloads the package, verifies the digest, and writes it to UXP temporary storage.
- The UXP shell API opens the verified CCX file. Creative Cloud Desktop owns the actual install and asks the user to confirm.
- UXP does not expose a supported API for silently replacing the currently running plugin.

## Boundaries and known gaps

- Shared core and subtitle packages must not import Adobe UXP or Premiere DOM types.
- The UXP runtime, TinyASR C-API exports, model loading, and Premiere EncoderManager integration still require end-to-end validation inside Premiere Pro 2026. CI compilation alone does not prove host compatibility.
- The current WAV decoder supports PCM 16-bit or IEEE float32, mono/stereo, and caps each input at 10 minutes.
- Selected-clip-only rendering remains a future milestone. Premiere 26.x does not expose a documented UXP API to create CaptionTrack items directly; the supported workflow is to import SRT into the Project panel and place it on the sequence. Editable MOGRT Source Text manipulation is available from Premiere 27.0; it is version-gated and requires a user-provided text-editable template.
- Single-threaded WebAssembly avoids requiring cross-origin isolation and SharedArrayBuffer. It may be slower than upstream multithreaded browser benchmarks.
- After Effects is out of scope for this Premiere 2026 milestone.

## Security

- Request only the UXP file picker and the explicitly required network domains.
- Audio never leaves the local device.
- Model and installer downloads are integrity-checked before use.
- Do not bundle user audio, transcripts, access tokens, or model weights in Git.
