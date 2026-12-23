# Codeshelf

> **Remember how you solved it, not just the code you wrote.**

![CI](https://github.com/sagarkrjha/codeshelf/actions/workflows/ci.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6.svg)

Codeshelf is a **local-first developer memory** for saving, organizing, searching, and reusing code solutions across **VS Code**, **Desktop (Electron)**, and **Web**. All data stays on your machine in plain JSON (`~/.codeshelf/snippets.json` and `~/.codeshelf/config.json`) — no account, no mandatory cloud, no proprietary database.

## The Problem

Developers rarely lose code — they lose the *context* behind fixes they already solved:
- *What problem did this function actually fix?*
- *What edge cases or limitations broke it?*
- *Where did the idea come from?*

## Why Codeshelf?

| Unlike... | Codeshelf... |
|-----------|--------------|
| **GitHub Gists** | Works 100% offline in plain local JSON with zero cloud dependency. |
| **VS Code native snippets** | Stores structured problem context, limitations, sources, and revision history. |
| **Cloud-locked snippet tools** | Keeps your knowledge in human-readable files you own and can back up with any tool. |

## Key Features (Implemented)

- **Context-rich snippets**: Optional `problemStatement`, `limitations`, `sourceUrl`, and `relatedSnippetIds` alongside code, tags, categories, and complexity.
- **Single-step contextual search in VS Code**: Live `createQuickPick` powered by `rankSnippetsWithReasons()` shows *why* each snippet matched (`title`, `problem`, `tag`, `metadata`, `description`, `code`). Press **Enter** to insert at the cursor, or use inline buttons to copy code or open the source URL.
- **Optional contextual capture in VS Code**: Select code → capture → optionally add `problemStatement`, `limitations`, and `sourceUrl` (Enter to skip).
- **Revision history & Myers diff**: Built-in revision snapshots, line-level diffs, conflict preservation on equal-timestamp divergent edits, and deletion tombstones (`tombstones.json`).
- **Duplicate detection**: `findDuplicateSnippets()` flags exact whitespace-normalized and near-duplicate snippets (with separate `codeSimilarity` and `titleSimilarity` scores).
- **Optional Gemini AI autofill**: Bring your own key (stored only in `~/.codeshelf/config.json`, `0o600` on POSIX, never in `localStorage`).

## Supported Platforms & Status

| Platform | Persistence | Cross-Process `.lock` | Verification Status |
|----------|-------------|----------------------|---------------------|
| **Linux Desktop** | Atomic `.tmp` + `fsyncSync` + `renameSync` | Ownership-token `.lock` + PID check | Verified locally & in CI |
| **VS Code Extension** | Atomic `.tmp` + `fsyncSync` + `renameSync` + `tombstones.json` | Ownership-token `.lock` + PID check | Verified locally & in CI |
| **Windows Desktop** | Same atomic write path | Same `.lock` path | CI build & tests pass; no physical hardware test |
| **macOS Desktop** | Same atomic write path | Same `.lock` path | CI build & tests pass; no physical hardware test |
| **Browser (Chromium)** | File System Access API (`createWritable`) | Unavailable (browser limit) | No POSIX `fsync`/locking |
| **Browser (Firefox / Safari)** | `localStorage` fallback | Unavailable | Local browser storage only |

## Installation

- **VS Code Extension**: Download `codeshelf-0.4.1.vsix` from the [latest release](https://github.com/sagarkrjha/codeshelf/releases) and run:
  ```bash
  code --install-extension codeshelf-0.4.1.vsix
  ```
- **Desktop App**: Download the Linux, Windows, or macOS installer from [GitHub Releases](https://github.com/sagarkrjha/codeshelf/releases).

## Quick Start

1. Select any code in VS Code and run **CodeShelf: Capture Selection** from the Command Palette.
2. Add a title, folder, tags, and (optionally) the **problem solved**, **limitations**, and **source URL**.
3. Later, run **CodeShelf: Search Snippets**, type the problem description, and press **Enter** to insert directly at your cursor.

## Architecture Overview

```
VS Code Extension (apps/vscode)  ─┐
Desktop Electron (apps/desktop)  ─┼──► ~/.codeshelf/snippets.json (+ tombstones.json, config.json)
Web App / Vite Dev (apps/web)    ─┘         ▲
                                            │
                          @codeshelf/shared (models, sync, diff, markdown, similarity)
```

## Technology Stack

- **UI**: React 19, Tailwind CSS, Vite 8
- **Desktop**: Electron 44 (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, CSP)
- **Extension**: VS Code Extension API (`esbuild` bundle)
- **Shared Core**: TypeScript 7, Node.js 26, pnpm 12 workspaces

## Data Storage, Backup & Privacy

- All data is stored locally in `~/.codeshelf/`.
- Desktop and VS Code use ownership-token `.lock` files (`O_CREAT | O_EXCL` with PID-liveness check) and atomic sibling `.tmp` + `fsyncSync` + `renameSync`.
- Corrupt `snippets.json` files are **never** silently overwritten with seed data (Desktop backs up corrupt files to `*.corrupt.<timestamp>.bak`; VS Code aborts writes on strict read errors).
- Gemini API keys are stripped from `localStorage` and Vite `/api/storage/config` HTTP/WebSocket payloads.
- All rendered Markdown HTML is sanitized with **DOMPurify**.

## Development Setup & Testing

```bash
pnpm install --frozen-lockfile
pnpm --filter @codeshelf/shared build
pnpm typecheck          # 4/4 workspace packages pass
pnpm test               # 91/91 tests pass
pnpm run build          # Production build for all workspaces
pnpm audit --audit-level=high   # 0 critical, 0 high
```

Run individual clients:
```bash
pnpm web:dev            # Web app (Vite dev server)
pnpm desktop:dev        # Electron desktop app
pnpm vscode:package     # Build apps/vscode/codeshelf-0.4.1.vsix
```

Benchmarks (1k / 10k / 50k real measurements): see [docs/BENCHMARKS.md](docs/BENCHMARKS.md).

## Roadmap (Planned / Not Yet Complete)

- Full Desktop/Web UI forms for `problemStatement`, `sourceUrl`, `limitations`, and `relatedSnippetIds`.
- Native MiniGit integration behind the existing `packages/shared/src/version-control/` boundary (deferred until SDK is ready).
- Runtime verification on physical Windows and macOS hardware.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/STORAGE.md](docs/STORAGE.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/BENCHMARKS.md](docs/BENCHMARKS.md)
- [docs/VERSION-CONTROL.md](docs/VERSION-CONTROL.md)
- [docs/MIGRATION.md](docs/MIGRATION.md)
- [docs/CHANGELOG.md](docs/CHANGELOG.md)

## Contributing & License

Pull requests and issues are welcome via [GitHub Issues](https://github.com/sagarkrjha/codeshelf/issues). See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

Licensed under the **MIT License** — see [LICENSE](LICENSE).
