# Security Policy

## Reporting a Vulnerability

If you discover a security issue in SnapLingo—especially around local credential storage, proxy handling, OCR/translation request handling, or OS permissions—please report it responsibly via [GitHub Security Advisories](https://github.com/gamilian/snaplingo/security/advisories/new) instead of opening a public issue.

When reporting, please include:

- SnapLingo version and operating system (including architecture, e.g., macOS arm64 / Windows x64)
- Steps to reproduce or proof of concept
- Potential impact and suggested mitigation, if known

## Verifying Downloads

Official binaries are built on GitHub Actions and published on [GitHub Releases](https://github.com/gamilian/snaplingo/releases) together with `SHA256SUMS.txt` and per-target `*.build.json` metadata. Always verify download checksums before installing:

- **macOS**: `shasum -a 256 <file>.dmg`
- **Windows (PowerShell)**: `Get-FileHash .\<file> -Algorithm SHA256`

## Local Data & Credentials

User settings, provider API keys, history, favorites, and logs are stored locally in `snaplingo.db` inside the application data directory (with user-only filesystem permissions `0700` / `0600` on Unix systems). SnapLingo does not upload user screenshots, OCR text, or credentials to any first-party server; network requests go only to the translation/OCR endpoints you choose to use.
