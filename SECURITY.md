# Security Policy

## Reporting

Please do not publish credentials, access tokens, private audio, personal transcripts, or other sensitive data in public issues.

For a suspected vulnerability, contact the repository maintainer privately through GitHub rather than opening a public issue with exploit details.

## Project security requirements

- Never commit API keys, OAuth secrets, access tokens, or local environment files.
- Never upload user audio unless the user explicitly chooses a cloud provider and confirms the upload.
- Keep local-only processing functional without network access.
- Request only the narrowest UXP filesystem and network permissions needed.
- Do not commit model binaries or private evaluation media; document reproducible download sources and checksums instead.
