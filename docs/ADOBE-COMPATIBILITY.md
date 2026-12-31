# Adobe Compatibility Notes

Last reviewed: 2026-12-31

## Premiere Pro

The product compatibility target is Premiere Pro 2024 and later. This requires two host adapters because UXP is not available in Premiere 2024 / 24.x.

| Premiere Pro version | Adapter | Status / strategy |
| --- | --- | --- |
| 2024 / 24.x through 25.5.x | CEP + ExtendScript bridge | Legacy compatibility adapter |
| 25.6 and later (including 2026) | UXP, Manifest v5 | Primary adapter for new development |

- Adobe's UXP getting-started guide lists Premiere Pro 25.6 or later and UXP Developer Tool 2.2 or later.
- The existing UXP manifest remains scoped to `minVersion: 25.6.0`; do not lower this value to pretend UXP works in Premiere 2024.
- Build the CEP panel as a separate adapter/package. It must call the same shared core and must not fork ASR, transcript, or subtitle logic.
- CEP is a compatibility bridge, not the long-term platform. Adobe's transition roadmap says Premiere will stop accepting new CEP submissions to Adobe Marketplace in December 2027, disable CEP by default in December 2028, and remove CEP from app versions released after December 2029. Independent distribution and per-version testing still need to be considered.
- UXP file access is permission-based. The UXP prototype requests access through a user file picker and deliberately does not request unrestricted filesystem access.
- The Premiere DOM and UXP core APIs are separate surfaces. Host-specific project and sequence operations belong in the corresponding Premiere adapter.

### Compatibility policy

- Treat Premiere 2024 (24.x) as the minimum product target, but verify each supported minor release on Windows and macOS before marking it fully supported.
- Keep the UXP and CEP adapters independently buildable and testable.
- Feature-detect host capabilities; never infer API availability from the UI version string alone.
- If a feature cannot be implemented consistently in both adapters, document it as a version-specific capability rather than silently degrading or breaking the shared workflow.
- Do not promise compatibility with every point release until it has passed the compatibility test matrix.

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
