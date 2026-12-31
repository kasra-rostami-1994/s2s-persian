# S2S Persian

Persian-first speech-to-text and subtitle toolkit for Adobe Premiere Pro and After Effects.

> **Status:** Early development. The first milestone is a local-first Premiere Pro proof of concept that transcribes a short Persian/English audio sample and exports timestamped SRT.

## Product principles

- Persian (fa-IR) and English (en-US) are first-class languages.
- Local speech recognition is the default.
- Cloud processing is optional and requires explicit user consent.
- ASR engines are replaceable behind provider interfaces.
- Premiere Pro and After Effects integrations share a host-agnostic processing core.
- No audio is uploaded without a clear, affirmative user action.

## Planned capabilities

- Timestamped Persian/English transcription
- Editable transcript
- SRT and WebVTT export
- Premiere Pro caption workflow
- After Effects text-layer workflow
- Basic kinetic typography
- Local and opt-in cloud recognition

## Development status

See [docs/ROADMAP.md](docs/ROADMAP.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

The initial implementation targets Premiere Pro UXP. After Effects integration will use its UXP host adapter where supported, with a separately maintained compatibility path if stable-release support requires it.

## Development

Requirements and exact setup commands will be documented as the first working packages land. Do not commit credentials, API keys, private audio, or generated model weights.

## Security

Please do not publish secrets, customer media, or private transcripts in issues or pull requests. See [SECURITY.md](SECURITY.md).
