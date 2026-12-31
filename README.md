# S2S Persian

**Persian-first speech-to-text and subtitle toolkit for Adobe Premiere Pro and After Effects.**

S2S Persian is an open-source, local-first toolkit for Persian and English transcription, transcript editing, and subtitle workflows inside Adobe video applications.

> **Development status — 0.1.0 foundation:** the Premiere CEP compatibility panel has a bilingual caption editor and SRT export. Audio selection is available, but automatic speech recognition is not connected yet. The Premiere UXP panel is an early shell. Do not treat this repository as a finished transcription product yet.

## What it is

- Persian (fa) and English (en) are first-class languages.
- Local speech recognition is the default product direction.
- Cloud processing, if added, will require explicit per-operation consent.
- CEP and UXP host adapters share the same TypeScript transcript and subtitle packages.
- The first target is Premiere Pro 2024 and later.
- After Effects support is planned separately and will follow the stable availability and API coverage of its UXP platform.

## Premiere Pro compatibility

| Premiere Pro | Extension technology | Current state |
| --- | --- | --- |
| 2024 (24.x) through 25.5 | CEP | Compatibility panel; manual captions and SRT export |
| 25.6 and later, including 2026 | UXP | Early panel shell; ASR and export workflow still in development |

The CEP adapter is a legacy compatibility path. UXP is the primary platform for new Premiere features. See [Adobe compatibility notes](docs/ADOBE-COMPATIBILITY.md).

## Download

There is no signed end-user installer or stable release yet.

**For source code:** open the [GitHub repository](https://github.com/kasra-rostami-1994/s2s-persian), select the `foundation` branch, then choose **Code → Download ZIP**. Or clone it:

```bash
git clone --branch foundation https://github.com/kasra-rostami-1994/s2s-persian.git
cd s2s-persian
```

**For a prebuilt development bundle:** open the repository's **Actions** tab, select the latest successful **CI** run on `foundation`, and download its `s2s-persian-adobe-panels` artifact. It contains the CEP and UXP development bundles. GitHub artifacts are temporary CI outputs, not signed installers.

## Build from source

Requirements:

- Node.js 22
- pnpm 10.0.0
- Adobe Premiere Pro 2024 or later for host testing
- UXP Developer Tool 2.2 or later for the UXP panel

Install dependencies and build all workspace packages:

```bash
pnpm install
pnpm build
pnpm test
pnpm typecheck
```

The built extensions are written to:

- CEP: `apps/premiere-cep/dist/`
- UXP: `apps/premiere-uxp/dist/`

## Install in Premiere Pro

Choose the adapter that matches the Premiere version. Detailed instructions, including platform-specific paths, are in [Installation Guide](docs/INSTALLATION.md).

### Premiere Pro 2024–25.5 (CEP)

Copy the contents of `apps/premiere-cep/dist` into the CEP extensions directory, enable unsigned extension loading for development, restart Premiere Pro, then open **Window → Extensions (Legacy) → S2S Persian**.

### Premiere Pro 25.6 and later (UXP)

Open UXP Developer Tool, add `apps/premiere-uxp/manifest.json`, load the plugin, and launch it in Premiere Pro.

## Current features

| Feature | CEP | UXP |
| --- | --- | --- |
| Bilingual panel UI (English/Persian) | Yes | English shell |
| Choose local audio file | Yes | Yes |
| Manual caption editing | Yes | Not yet |
| Timestamped SRT export | Yes | Not yet |
| Automatic local speech recognition | Not connected | Not connected |
| Timeline audio extraction | Not implemented | Not implemented |
| After Effects integration | Planned | Planned |

The CEP caption editor accepts start/end times in seconds and exports UTF-8 SubRip (.srt). It does not claim to transcribe the selected audio automatically.

## Privacy and security

The current panels do not upload audio. No network permission is declared for the UXP panel. Do not commit credentials, private recordings, customer transcripts, or model weights. See [SECURITY.md](SECURITY.md).

## Project documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Adobe compatibility](docs/ADOBE-COMPATIBILITY.md)
- [Installation guide](docs/INSTALLATION.md)
- [ASR evaluation protocol](docs/ASR-EVALUATION.md)
- [Security policy](SECURITY.md)

## License

A project license will be selected and added before the first public distributable release. Until then, do not assume the repository grants redistribution rights to its code or third-party model assets.
