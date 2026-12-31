# S2S Persian

**Persian-first local speech recognition and subtitle editing for Adobe Premiere Pro 2026.**

S2S Persian is a public development project for Persian and English speech-to-text inside Premiere Pro. Its first active host target is Premiere Pro 2026 (26.0+) using Adobe UXP. Audio recognition runs locally after the model has been downloaded.

> **Development status — 0.2.0:** the Premiere 2026 UXP panel now includes a Whisper.cpp WebAssembly integration, WAV decoding/resampling, timestamped subtitle editing, SRT export, and a verified-update flow. The source and CI build are in place, but the engine has not yet been validated inside the user's Premiere installation. This is an integration build, not a stable production release.

## Implemented

- Persian and English transcription, with automatic language detection.
- Local Whisper.cpp inference in WebAssembly; no audio upload.
- First-run download of the multilingual Whisper base model (about 142 MB), SHA-256 verified and cached in the plugin's persistent data folder.
- WAV input: PCM 16-bit or IEEE float32, mono or stereo, up to 10 minutes per file.
- Automatic conversion to 16 kHz mono PCM.
- Timestamped segments, editable text, and UTF-8 SRT export.
- In-panel update check against stable GitHub Releases. The downloaded CCX package is SHA-256 verified before it is opened in Adobe Creative Cloud Desktop.

## Current limitations

- File mode accepts a selected WAV file. Timeline mode can render the full active Premiere sequence to a temporary WAV using a user-selected audio-only WAV export preset (.epr). Selected-clip-only rendering is not implemented yet.
- Captions can be edited and exported as SRT, but direct insertion into a native Premiere caption track is not implemented.
- MP3, AAC, M4A, video decoding, long-file chunking, diarization, word-level timestamps, and live microphone transcription are not included.
- Whisper base is a practical starting point, not a claim of best-in-class Persian accuracy. Benchmarking is still required.
- The update action downloads and verifies a CCX installer, then opens Adobe's installer. Creative Cloud Desktop still requires the user to confirm installation; UXP does not provide a supported silent self-replacement API.
- The updater becomes usable after the first stable GitHub Release containing S2S-Persian.ccx is published. No release has been published by this development work.

## Target platform

| Host | Current target |
| --- | --- |
| Premiere Pro 2026 (26.0+) | Active UXP target |
| Premiere Pro 2025 and earlier | Not in active scope; legacy CEP source is retained but not built |
| After Effects | Not implemented |

The UXP manifest deliberately sets minVersion to 26.0.0. Older Premiere support can be reconsidered later.

## Download

There is not yet a stable end-user installer.

**Source ZIP:** open the [GitHub repository](https://github.com/kasra-rostami-1994/s2s-persian), select the foundation branch, then choose Code → Download ZIP. Or clone the repository:

    git clone --branch foundation https://github.com/kasra-rostami-1994/s2s-persian.git
    cd s2s-persian

**Prebuilt development bundle:** open [GitHub Actions](https://github.com/kasra-rostami-1994/s2s-persian/actions), select the latest successful CI run on foundation, and download the s2s-persian-premiere-2026 artifact. It contains the UXP panel and compiled Whisper WebAssembly runtime. CI artifacts are temporary development outputs, not stable installers.

## Install the development build

1. Install Adobe Premiere Pro 2026 and UXP Developer Tool 2.2 or later.
2. Extract the CI artifact, or build the project as described in the installation guide.
3. In UXP Developer Tool, choose Add Plugin and select apps/premiere-uxp/manifest.json.
4. Load the plugin and launch it in Premiere Pro.
5. In Premiere, open Window → UXP Plugins → S2S Persian.

For a packaged stable build, download S2S-Persian.ccx from GitHub Releases and open it with Creative Cloud Desktop.

## Build from source

Requirements: Node.js 22, pnpm 10.0.0, CMake 3.20+, Emscripten SDK 3.1.64, and Git.

Install workspace dependencies with pnpm install. Then clone the pinned whisper.cpp source, remove the upstream pthread flags as done in CI, and build the Emscripten target in apps/premiere-uxp/engine. The complete reproducible commands are in docs/INSTALLATION.md.

After the engine build, run pnpm build, pnpm test, and pnpm typecheck.

## Use the plugin

1. Select a WAV file.
2. Choose Auto detect, Persian, or English.
3. For a file, select Transcribe. For the active sequence, select Transcribe active sequence and choose an audio-only WAV export preset (.epr) when prompted. The first run downloads and verifies the model; later runs use the local cached copy.
4. Review and edit each timestamped subtitle segment.
5. Choose Export SRT to save a UTF-8 subtitle file.
6. To check for a new plugin version, choose Check for updates. If a release is available, the verified CCX installer opens in Creative Cloud Desktop; confirm installation there and restart Premiere.

## Privacy and security

- Audio is processed locally and is not sent to an ASR service.
- Network access is used for the first model download and for checking/downloading plugin updates only.
- Model and installer downloads are integrity-checked before use.
- Do not commit credentials, private recordings, customer transcripts, or model weights.
- The repository does not yet include a project license. Public visibility alone does not grant redistribution rights.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Adobe compatibility](docs/ADOBE-COMPATIBILITY.md)
- [Installation guide](docs/INSTALLATION.md)
- [ASR evaluation protocol](docs/ASR-EVALUATION.md)
- [Third-party notices](apps/premiere-uxp/THIRD_PARTY_NOTICES.md)
- [Security policy](SECURITY.md)
