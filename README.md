# CodeShelf

> **CodeShelf remembers how you solved engineering problems, not just the code you wrote.**

CodeShelf is a local-first developer knowledge and snippet reuse tool across **VS Code**, **Desktop (Electron)**, and **Web**. All snippets and configuration live locally in plain JSON (`~/.codeshelf/snippets.json` and `~/.codeshelf/config.json`) with no mandatory cloud account.

## Core Workflow

1. **Capture** — Save code from VS Code or the Desktop/Web editor.
2. **Enrich** — Add context (`problemStatement`, `sourceUrl`, `limitations`, tags, categories, and optional Gemini AI autofill).
3. **Retrieve** — Use the single-step live VS Code QuickPick powered by `rankSnippetsWithReasons()` to search by problem, language, tag, or code and see *why* each snippet matched.
4. **Reuse** — Press **Enter** to insert directly at the cursor, or use inline buttons to copy code or open the source URL.
5. **Version** — Keep revision snapshots, Myers line diffs, and deletion tombstones.

## Platform Support & Limitations

| Platform | Persistence | Cross-Process `.lock` | Status |
|----------|-------------|----------------------|--------|
| **Linux Desktop** | Atomic `.tmp` + `fsyncSync` + `renameSync` | Ownership-token `.lock` + PID check | Verified on Linux x64 |
| **VS Code Extension** | Atomic `.tmp` + `fsyncSync` + `renameSync` + `tombstones.json` | Ownership-token `.lock` + PID check | Verified on Linux x64 |
| **Windows / macOS Desktop** | Same atomic write path | Same `.lock` path | Packaged in CI; runtime behavior not yet verified on real Windows/macOS hardware |
| **Browser (Chromium)** | File System Access API (`createWritable`) | Not available (browser API limit) | No POSIX `fsync`/locking |
| **Browser (Firefox / Safari)** | `localStorage` fallback | Not available | Local browser storage only |

## Security & Privacy

- **Local-first**: No account or cloud sync is required.
- **API keys**: Gemini integration is optional; keys are stripped from `localStorage`, stripped from Vite `/api/storage/config` HTTP/WebSocket payloads, and `config.json` is restricted to `0o600` on POSIX systems.
- **Electron hardening**: `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, `Content-Security-Policy`, IPC sender-frame validation (`isTrustedSender`), `DOMPurify` HTML sanitization, path containment checks (`realpathSync` + `path.relative`), and optional SHA-256 verification on update downloads.
- **Dependency audit**: `pnpm audit --audit-level=high` reports `0 critical, 0 high` vulnerabilities.

## Development Setup

```bash
pnpm install --frozen-lockfile
pnpm --filter @codeshelf/shared build
pnpm typecheck
pnpm test
```

Current verified status:
- **Typecheck**: 4/4 workspace packages pass (`packages/shared`, `apps/web`, `apps/vscode`, `apps/desktop`).
- **Tests**: **91/91** tests pass (`packages/shared`).
- **Benchmarks**: See [docs/BENCHMARKS.md](docs/BENCHMARKS.md).

### Run Individual Clients

```bash
pnpm web:dev       # Standalone web app (Vite dev server)
pnpm desktop:dev   # Electron desktop app
pnpm vscode:build  # Build VS Code extension
```

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Monorepo layout & module boundaries
- [docs/STORAGE.md](docs/STORAGE.md) — Atomic writes, `.lock` protocol, corrupt-file preservation
- [docs/SECURITY.md](docs/SECURITY.md) — Electron isolation, IPC validation, XSS sanitization
- [docs/BENCHMARKS.md](docs/BENCHMARKS.md) — Reproducible 1k / 10k / 50k benchmark results
- [docs/VERSION-CONTROL.md](docs/VERSION-CONTROL.md) — Future MiniGit abstraction boundary (not yet wired)
- [docs/MIGRATION.md](docs/MIGRATION.md) — Legacy-to-file-per-snippet migration planner
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — Release history

## License

MIT — see [LICENSE](LICENSE).
