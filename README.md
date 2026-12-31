# S2S Persian

**Persian-first local speech recognition and subtitle editing for Adobe Premiere Pro 2026.**

S2S Persian is a local-first speech-to-text toolkit for Persian and English inside Premiere Pro 2026 (26.0+) using Adobe UXP. Audio is processed on the user's computer; no cloud ASR service is enabled.

> **Development status — 0.4.0:** the panel offers Whisper Base (default) and TinyASR as selectable local engines, sequential comparison, editable timestamped results, SRT export and import into the Premiere Project panel. Premiere 27.0+ can also populate editable MOGRT text clips from a user-provided template. The engines and Premiere timeline integration still require validation in the actual Premiere host; this is a development build, not a stable production release.

## Recognition engines

- **TinyASR:** separate compact Persian and English model packs. First download is about 36 MiB for Persian or 32 MiB for English. The shared Silero VAD asset and optional language detector are downloaded when needed. TinyASR's Persian model also documents native English code-switching support.
- **Whisper (default):** multilingual whisper.cpp Base model, about 142 MiB, downloaded on first use.
- **Compare both:** runs TinyASR and Whisper sequentially on the same input. Each provider's model/runtime references are explicitly released before the next engine starts. Each result remains separate; switch between them, edit the selected transcript, and export that result as SRT.
- Model/runtime assets are pinned to upstream revisions and checked against Git blob SHA-1 identifiers before use. Model files are cached in UXP persistent storage and are not included in the source repository or CCX installer.

The model sizes are download sizes, not total runtime memory requirements. Actual Persian/English accuracy and speed must be measured on representative recordings; upstream benchmark claims are not presented as S2S results.

## Implemented

- Premiere Pro 2026 UXP panel.
- WAV input: PCM 8/16/24/32-bit or IEEE float32/64, mono or stereo, 8–192 kHz, up to 10 minutes and 256 MiB per file.
- Automatic conversion to 16 kHz mono audio.
- TinyASR and Whisper local inference providers.
- Auto language detection for TinyASR through its lightweight Tinylid model; Whisper has its own language detection.
- Engine selection and sequential comparison mode.
- Timestamped segments, editable text, and UTF-8 SRT export.\n- Save and import the edited SRT into the active Premiere Project panel; drag it onto the sequence to create a native caption item.\n- Premiere 27.0+: insert one editable MOGRT graphic clip per segment using a user-selected text-editable template, on a new upper video track.
- Full active-sequence audio export through Premiere's EncoderManager using a user-selected audio-only WAV preset.
- In-panel update check against stable GitHub Releases. The downloaded CCX package is SHA-256 verified before it is opened in Adobe Creative Cloud Desktop.

## Current limitations and validation status

- The UXP runtime, both WASM engines, model downloads, file mode, and sequence export have not yet been validated end-to-end inside the user's Premiere Pro 2026 installation. CI compilation is not a substitute for host-runtime testing.
- File mode accepts WAV only. Sequence mode renders the full active sequence to a temporary WAV; selected-clip-only rendering is not implemented.
- Premiere 2026 (26.x): SRT is saved and imported into the Project panel, then must be dragged onto the sequence. The documented UXP API does not expose direct CaptionTrack item creation.\n- Automatic per-segment editable MOGRT text insertion requires Premiere 27.0+ and a text-editable MOGRT template; this is not available in Premiere 2026 (26.x).
- MP3, AAC, M4A, video decoding, diarization, and live microphone transcription are not included.
- The current 10-minute audio limit is an initial guardrail. Long-file chunking and cancellation are future work.
- TinyASR requires one recognition language per run. Auto mode uses Tinylid to choose Persian or English; uncertain detection asks the user to select a language manually.
- The update action downloads and verifies a CCX installer, then opens Adobe's installer. Creative Cloud Desktop still requires the user to confirm installation; UXP does not provide a supported silent self-replacement API.
- No stable end-user release has been published by this development work.

## Target platform

| Host | Current target |
| --- | --- |
| Premiere Pro 2026 (26.0+) | Active UXP target |
| Premiere Pro 2025 and earlier | Not in active scope; legacy CEP source is retained but not built |
| After Effects | Not implemented |

## Download and install

There is not yet a stable end-user installer.

**Source:** open the [GitHub repository](https://github.com/kasra-rostami-1994/s2s-persian), select the `foundation` branch, then choose Code → Download ZIP. Or clone:

    git clone --branch foundation https://github.com/kasra-rostami-1994/s2s-persian.git
    cd s2s-persian

**Prebuilt development bundle:** open [GitHub Actions](https://github.com/kasra-rostami-1994/s2s-persian/actions), select the latest successful CI run on `foundation`, and download the `s2s-persian-premiere-2026` artifact. CI artifacts are temporary development outputs, not stable installers.

For local development, install Node.js 22, pnpm 10, CMake 3.20+, Emscripten SDK 3.1.64, and Git. Follow [docs/INSTALLATION.md](docs/INSTALLATION.md) for the Whisper build and plugin loading steps. CI fetches the pinned TinyASR WebAssembly runtime automatically.

## Use the plugin

1. Choose a WAV file or select **Transcribe active sequence** in Premiere.
2. Choose Auto detect, Persian, or English.
3. Whisper Base is selected by default; you can choose TinyASR or Compare both.
4. The first run downloads only the required engine/model assets; later runs use cached copies.
5. In comparison mode, switch between the two result tabs. Edit the selected transcript.
6. Export the selected result as a UTF-8 SRT file, or save/import it into the active Premiere project.\n7. On Premiere 27.0+, optionally create editable MOGRT text clips from a text-editable template.

## Privacy and security

- Audio is processed locally and is not sent to an ASR service.
- Network access is used only for first-use engine/model downloads and plugin update checks.
- Runtime and model assets are pinned and integrity-checked before use.
- Do not commit credentials, private recordings, customer transcripts, or model weights.
- Third-party licenses and notices are included in [apps/premiere-uxp/THIRD_PARTY_NOTICES.md](apps/premiere-uxp/THIRD_PARTY_NOTICES.md).

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Adobe compatibility](docs/ADOBE-COMPATIBILITY.md)
- [Installation guide](docs/INSTALLATION.md)
- [ASR evaluation protocol](docs/ASR-EVALUATION.md)
- [Third-party notices](apps/premiere-uxp/THIRD_PARTY_NOTICES.md)
- [Security policy](SECURITY.md)
