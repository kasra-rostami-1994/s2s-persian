# S2S Persian — Premiere Pro 2026 UXP

## Requirements

- Adobe Premiere Pro 2026 (26.0+)
- UXP Developer Tool 2.2+
- Node.js 22 and pnpm 10.0.0
- CMake 3.20+ and Emscripten 3.1.64 to build the local Whisper runtime

## Features in the current integration build

- Local TinyASR and whisper.cpp WebAssembly inference, with Whisper Base as the default engine.
- TinyASR uses a compact Persian model (about 36 MiB) or English model (about 32 MiB); shared VAD and language-detection assets are fetched only when required.
- Whisper uses the multilingual Base model (about 142 MiB).
- Select TinyASR, Whisper, or sequentially compare both on the same audio.
- Per-engine processing-time and segment-count feedback in comparison mode.
- Persian, English, or automatic language selection.
- WAV PCM 8/16/24/32-bit and IEEE float32/64 decoding, stereo-to-mono mixdown, and 16 kHz resampling (8–192 kHz input).
- Timestamped editable transcript segments and UTF-8 SRT export.\n- Import the generated SRT into the active Premiere project; drag it onto the sequence to create a native caption item.\n- Premiere 27.0+: insert one editable MOGRT graphic clip per transcript segment, on a new upper video track, using a user-selected text-editable template.
- In-panel GitHub update check, SHA-256 verification, and CCX installer handoff.

Each engine's assets are downloaded only when needed, integrity-checked, and cached in the plugin's persistent UXP data folder. Audio is not uploaded.

## Build the UXP panel

From the repository root, install dependencies and build the Emscripten runtime first. Follow the complete commands in the installation guide.

Then run:

    pnpm --filter @s2s-persian/premiere-uxp build
    pnpm --filter @s2s-persian/premiere-uxp typecheck

The plugin loads dist/main.js, dist/whisper.js, and the pinned dist/tinyasr.wasm runtime.

## Install for development

Load apps/premiere-uxp/manifest.json in UXP Developer Tool and launch the plugin in Premiere Pro 2026.

## Known limitations

- WAV input only (PCM 16-bit or float32, mono/stereo), maximum 10 minutes.
- Full active-sequence rendering is supported through a user-selected audio-only WAV export preset (.epr); selected-clip-only rendering is not implemented.
- Premiere 2026 (26.x): SRT is imported into the Project panel and must be dragged onto the sequence; direct CaptionTrack creation is not exposed by the documented UXP API.\n- Editable MOGRT text population requires Premiere 27.0+ because the MogrtText API was introduced in 27.0. Premiere 2026 users can still use the SRT caption workflow.
- Single-threaded WASM prioritizes UXP runtime compatibility over maximum throughput.
- Runtime and model performance must be verified in the actual Premiere host before stable release.
- The update flow opens Adobe's CCX installer; Adobe's confirmation and Premiere restart are still required.
