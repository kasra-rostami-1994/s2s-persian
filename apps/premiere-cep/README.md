# Premiere Pro CEP Adapter

Compatibility adapter for Premiere Pro 2024 (24.x) and later releases where CEP remains available.

## Build

From the repository root:

```bash
pnpm install
pnpm --filter @s2s-persian/premiere-cep build
pnpm --filter @s2s-persian/premiere-cep typecheck
```

The distributable development folder is `apps/premiere-cep/dist/`.

## Install

Copy the contents of `dist/` into:

- Windows: `%APPDATA%\Adobe\CEP\extensions\S2S-Persian`
- macOS: `~/Library/Application Support/Adobe/CEP/extensions/S2S-Persian`

Enable CEP PlayerDebugMode for local unsigned development, restart Premiere Pro, and open **Window → Extensions (Legacy) → S2S Persian**. See [the installation guide](../../docs/INSTALLATION.md) for details.

## Current functionality

- English and Persian panel UI.
- Local audio-file selection through the CEP file picker.
- Add/remove caption cues with start/end times.
- UTF-8 SRT export through the shared `@s2s-persian/subtitles` package.
- Premiere host version detection through the ExtendScript bridge.

Automatic speech recognition is not connected. Selecting an audio file does not trigger transcription. Timeline audio extraction and automatic caption insertion are also not implemented.
