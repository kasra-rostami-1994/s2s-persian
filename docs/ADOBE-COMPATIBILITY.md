# Adobe Compatibility Notes

Last reviewed: 2026-12-31

## Active target: Premiere Pro 2026

The active product target is Adobe Premiere Pro 2026 (26.0+) using UXP Manifest v5.

| Premiere Pro version | Project status |
| --- | --- |
| 2026 (26.0+) | Active target; UXP panel |
| 2025 (25.x) and earlier | Not in current support scope |
| After Effects | Not implemented |

The UXP manifest sets host.minVersion to 26.0.0. Do not lower it to imply support for older Premiere releases. Adobe's Premiere UXP platform is available in earlier host versions, but this project is intentionally focusing its first complete build on Premiere 2026.

The earlier CEP adapter remains in apps/premiere-cep as legacy source, but it is excluded from the active pnpm workspace and is not included in the current installer artifact. Older Premiere support can be revisited after the 2026 workflow is validated.

## UXP requirements

- Premiere Pro 2026 (26.0+) for the current manifest target.
- UXP Developer Tool 2.2 or later for development loading.
- Manifest v5.
- User-selected audio and SRT paths use the UXP file picker.
- Network access is restricted to GitHub release/update endpoints and Hugging Face model download endpoints.

## Distribution and update behavior

Adobe distributes independent UXP plugins as CCX packages. Creative Cloud Desktop handles installation and requires user confirmation for a package obtained outside Marketplace. The in-panel updater automates release checking, package download, SHA-256 verification, and opening the CCX installer. It does not bypass Adobe's install confirmation or silently replace the running plugin.

## After Effects

After Effects support is not part of the current milestone. It will be reconsidered only after Premiere 2026 is stable and Adobe's stable UXP availability and required layer/text APIs are verified.

## References

- [Premiere UXP: Getting started](https://developer.adobe.com/premiere/uxp/plugins/)
- [Premiere UXP manifest](https://developer.adobe.com/premiere/uxp/plugins/concepts/manifest/)
- [Premiere UXP filesystem operations](https://developer.adobe.com/premiere/uxp/resources/recipes/filesystem-operations/)
- [UXP network operations](https://developer.adobe.com/uxp/guides/how-to/recipes/network/)
- [UXP external process and shell API](https://developer.adobe.com/uxp/guides/how-to/recipes/external-process/)
- [Package a Premiere UXP plugin](https://developer.adobe.com/premiere/uxp/plugins/distribution/package/)
- [Install a Premiere UXP plugin](https://developer.adobe.com/premiere/uxp/plugins/distribution/install/)
- [whisper.cpp](https://github.com/ggml-org/whisper.cpp)
- [whisper.cpp model checksums](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md)
