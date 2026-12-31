# S2S Persian — Premiere Pro 2026 UXP

## Requirements

- Adobe Premiere Pro 2026 (26.0+)
- UXP Developer Tool 2.2+
- Node.js 22 and pnpm 10.0.0
- CMake 3.20+ and Emscripten 3.1.64 to build the local Whisper runtime

## Features in the current integration build

- Local multilingual Whisper.cpp WebAssembly inference.
- Persian, English, or automatic language selection.
- WAV PCM16 / float32 decoding, stereo-to-mono mixdown, and 16 kHz resampling.
- Timestamped editable transcript segments.
- UTF-8 SRT export.
- In-panel GitHub update check, SHA-256 verification, and CCX installer handoff.

The first model download is about 142 MB. It is verified and cached in the plugin's persistent UXP data folder. Audio is not uploaded.

## Build the UXP panel

From the repository root, install dependencies and build the Emscripten runtime first. Follow the complete commands in the installation guide.

Then run:

    pnpm --filter @s2s-persian/premiere-uxp build
    pnpm --filter @s2s-persian/premiere-uxp typecheck

The plugin loads dist/main.js and dist/whisper.js.

## Install for development

Load apps/premiere-uxp/manifest.json in UXP Developer Tool and launch the plugin in Premiere Pro 2026.

## Known limitations

- WAV input only (PCM 16-bit or float32, mono/stereo), maximum 10 minutes.
- Full active-sequence rendering is supported through a user-selected audio-only WAV export preset (.epr); selected-clip-only rendering is not implemented.
- No native caption-track insertion yet; export SRT and import it into Premiere.
- Single-threaded WASM prioritizes UXP runtime compatibility over maximum throughput.
- Runtime and model performance must be verified in the actual Premiere host before stable release.
- The update flow opens Adobe's CCX installer; Adobe's confirmation and Premiere restart are still required.
