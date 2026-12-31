# Security Policy

## Reporting

Please do not publish credentials, access tokens, private audio, personal transcripts, or other sensitive data in public issues.

For a suspected vulnerability, contact the repository maintainer privately through GitHub rather than opening a public issue with exploit details.

## Project security requirements

- Never commit API keys, OAuth secrets, access tokens, local environment files, private audio, or user transcripts.
- Never upload user audio. The current ASR path is local-only and has no cloud transcription provider.
- After the Whisper model has been downloaded and cached, transcription must work without a network connection.
- Network permissions are restricted to the pinned Hugging Face model source and GitHub release/update endpoints.
- Verify the model's pinned SHA-256 checksum before caching or loading it.
- Verify the SHA-256 digest of every downloaded CCX update before opening it.
- Require explicit user consent before opening the CCX installer through the UXP shell API; Creative Cloud Desktop owns the final install confirmation.
- Request only the narrowest UXP filesystem and network permissions needed.
- Do not commit model binaries or private evaluation media; document reproducible download sources and checksums instead.
