# Premiere Pro UXP Prototype

## Requirements

- Adobe Premiere Pro 25.6 or later
- UXP Developer Tool 2.2 or later
- Node.js 22
- pnpm 10.0.0

## Build

From the repository root:

```bash
pnpm install
pnpm --filter @s2s-persian/premiere-uxp build
```

Then load `apps/premiere-uxp/manifest.json` in UXP Developer Tool and launch the plugin in Premiere Pro.

The build writes `apps/premiere-uxp/dist/main.js`. The generated `dist` directory is intentionally ignored by Git.

## Current status

This is a panel and file-picker shell, not yet a speech-recognition build. It can request a user-selected audio file and display its name. Audio decoding, local ASR, transcript editing, and SRT saving are the next implementation steps.

No network permission is declared in the manifest. The current prototype cannot upload audio.
