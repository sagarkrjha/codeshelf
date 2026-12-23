# Contributing to Codeshelf

Thank you for your interest in contributing to Codeshelf! Codeshelf is a free, local-first snippet library for developers across Web, Desktop (Electron), and VS Code.

## Getting Started

### Prerequisites

- **Node.js** 22+ (latest LTS recommended)
- **pnpm** 12+ (or run via `corepack`)
- **Git**

### Local Setup

```bash
git clone https://github.com/sagarkrjha/codeshelf.git
cd codeshelf
pnpm install
```

### Repository Structure

```text
packages/shared   # Core domain types, storage sync/merge, ranking, diff, AI helpers
apps/web          # React 19 + Vite web app (also used as desktop renderer)
apps/desktop      # Electron desktop app (Windows, macOS, Linux)
apps/vscode       # VS Code extension (.vsix)
```

### Common Commands

```bash
pnpm --filter @codeshelf/shared build   # Build shared package
pnpm typecheck                          # Typecheck all workspaces
pnpm test                               # Run unit & integration tests
pnpm run build                          # Build all workspaces
```

## Making Changes

1. **Check existing issues / discussions first.** For larger changes or new features, open an idea in [GitHub Discussions](https://github.com/sagarkrjha/codeshelf/discussions) before starting work.
2. **Claim an issue.** If you are picking up an open issue (especially `good first issue`), leave a short comment so others know you are working on it.
3. **Create a branch.** Use a clear prefix such as `feat/`, `fix/`, `docs/`, or `test/`.
4. **Keep changes focused.** Avoid unrelated refactors or unnecessary dependencies.
5. **Add or update tests** when fixing bugs (especially for storage, locking, sync, or search ranking) or adding behavior.
6. **Verify locally** before opening a PR:
   ```bash
   pnpm typecheck && pnpm test
   ```
7. **Use clear commit messages**, e.g. `feat(vscode): ...`, `fix(storage): ...`, `docs: ...`.

## Maintainer Response Policy

Codeshelf is maintained on a volunteer basis. Expected response targets:

- **Security vulnerabilities**: within 48 hours (report privately — see [SECURITY.md](SECURITY.md))
- **Data loss / crash bugs**: within 48–72 hours
- **General issues & PRs**: within 5–7 days

Thank you for helping make Codeshelf better!
