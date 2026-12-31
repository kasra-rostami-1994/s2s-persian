# Adobe Compatibility Notes

Last reviewed: 2026-12-31

## Premiere Pro

- Adobe's current UXP getting-started guide lists Premiere Pro 25.6 or later and UXP Developer Tool 2.2 or later.
- The initial plugin manifest uses Manifest v5 and targets `premierepro` with a minimum host version of 25.6.0.
- UXP file access is permission-based. The prototype requests access through a user file picker and deliberately does not request unrestricted filesystem access.
- The Premiere DOM and UXP core APIs are separate surfaces. Host-specific project and sequence operations belong in the Premiere adapter.

## After Effects

- Adobe provides an After Effects UXP API reference.
- Adobe announced UXP plugin development in After Effects Beta 27.1 in November 2026.
- The project will not claim stable After Effects support until Adobe ships UXP in a stable release and the required layer/text APIs are verified there.
- Keep AE-specific API calls behind a dedicated adapter. Do not import Premiere host APIs into shared packages.

## Transcription API note

Premiere's native `Transcript` API exposes clip transcription and transcript import/export capabilities in supported versions. It may be useful as an optional host capability or benchmark baseline, but it does not replace the project's local-first ASR provider architecture: available language packs are host-dependent, and Persian support must be verified on the target installation.

## References

- [Premiere UXP: Getting started](https://developer.adobe.com/premiere/uxp/plugins/)
- [Premiere UXP manifest](https://developer.adobe.com/premiere/uxp/plugins/concepts/manifest/)
- [Premiere UXP filesystem operations](https://developer.adobe.com/premiere/uxp/resources/recipes/filesystem-operations/)
- [Premiere UXP API changelog](https://developer.adobe.com/premiere/uxp/changelog/)
- [Premiere Transcript API](https://developer.adobe.com/premiere/uxp/ppro-reference/classes/transcript)
- [After Effects UXP API reference](https://developer.adobe.com/after-effects/uxp/after-effects-api/)
- [After Effects UXP public beta announcement](https://blog.developer.adobe.com/en/publish/2026/11/uxp-plugin-support-comes-to-after-effects-public-beta-now-open)
