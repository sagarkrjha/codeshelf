# Security Policy

## Supported Versions

Security fixes are applied to the latest minor release line:

| Version | Supported |
|---|---|
| `0.4.x` | Yes |
| `< 0.4.0` | No |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, please use [GitHub Private Vulnerability Reporting](https://github.com/sagarkrjha/codeshelf/security/advisories/new) on this repository.

Please include:

- A clear description of the vulnerability and its potential impact.
- Steps to reproduce (or a minimal proof of concept).
- Affected client (`apps/desktop`, `apps/vscode`, `apps/web`, or `packages/shared`), OS, and version.

You can expect an initial acknowledgment within **48 hours** and status updates as we investigate and prepare a fix.

## Security Scope

Areas of particular sensitivity in Codeshelf:

- **Electron desktop security** (`contextIsolation`, `sandbox`, IPC sender/input validation, update verification)
- **Local storage integrity & permissions** (`~/.codeshelf/snippets.json`, `.lock` files, path handling)
- **Vite dev storage endpoint** (loopback binding, origin checks, payload limits, secret stripping)
- **Optional BYOK Gemini API key handling** (storage permissions, redaction in errors/logs)
- **Markdown/HTML sanitization** (XSS prevention via DOMPurify)

We run `pnpm audit --audit-level=high` in CI as part of our standard validation workflow.
