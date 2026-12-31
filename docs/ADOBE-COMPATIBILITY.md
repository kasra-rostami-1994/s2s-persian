# Adobe Compatibility Notes

Last reviewed: 2026-12-31

## Premiere Pro

The product compatibility target is Premiere Pro 2024 (24.x) and later. Maintain two host adapters because the modern UXP adapter targets Premiere 25.6 and later, while the CEP adapter provides backward compatibility.

| Premiere Pro version | Adapter | Product role |
| --- | --- | --- |
| 2024 / 24.x through 25.5.x | CEP + ExtendScript bridge | Backward-compatibility adapter |
| 25.6 and later, including 2026 | UXP, Manifest v5 | Primary adapter for new development |

- Adobe's UXP getting-started guide lists Premiere Pro 25.6 or later and UXP Developer Tool 2.2 or later.
- The UXP manifest remains scoped to `minVersion: 25.6.0`; do not lower this value to imply UXP works in Premiere 2024.
- The CEP manifest targets Premiere 24.0 and later and requires CSXS 11.0. Exact host versions and operating systems still require real-world validation.
- CEP and UXP must reuse the same host-neutral core packages. Do not fork ASR, transcript, or subtitle logic.
- Feature-detect host capabilities; never infer API availability from the UI version string alone.

### CEP lifecycle

Adobe's 2026 Creative Cloud extensibility roadmap schedules the end of new Premiere CEP Marketplace submissions for December 2027, CEP being disabled by default in December 2028, and CEP removal from app versions released after December 2029. CEP remains a practical compatibility path for the earlier Premiere releases targeted by this project, but UXP is the long-term platform for new features. These are roadmap dates and should be rechecked before each release.

### Compatibility policy

- Keep the CEP and UXP adapters independently buildable and testable.
- Test each supported Premiere minor release on Windows and macOS before marking it verified.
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
- [Adobe CEP Premiere panel sample](https://github.com/Adobe-CEP/Samples/tree/master/PProPanel)
- [Adobe CEP to UXP transition roadmap](https://developer.adobe.com/uxp/migration-center/)
- [Adobe 2026 extensibility transition announcement](https://blog.developer.adobe.com/en/publish/2026/09/investing-in-the-future-of-creative-cloud-extensibility-uxp-comes-to-our-flagship-applications)
- [Premiere UXP API changelog](https://developer.adobe.com/premiere/uxp/changelog/)
- [Premiere Transcript API](https://developer.adobe.com/premiere/uxp/ppro-reference/classes/transcript)
- [After Effects UXP API reference](https://developer.adobe.com/after-effects/uxp/after-effects-api/)
- [After Effects UXP public beta announcement](https://blog.developer.adobe.com/en/publish/2026/11/uxp-plugin-support-comes-to-after-effects-public-beta-now-open)
