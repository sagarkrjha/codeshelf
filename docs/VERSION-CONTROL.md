# Version Control Architecture

CodeShelf defines a backend-agnostic version-control boundary in `packages/shared/src/version-control/`.

## Layers

```
CodeShelf Web / Desktop / VS Code
              │
    VersionControlService
              │
       MiniGitAdapter  (input & path-boundary validation)
              │
        MiniGitDriver  (native SDK / C API boundary)
              │
  Native MiniGit Engine (or UnavailableVersionControlAdapter)
```

## Components

- `errors/versionControlError.ts` — Structured `VersionControlError` with typed error codes (`UNAVAILABLE`, `NOT_INITIALIZED`, `INVALID_INPUT`, `CONFLICT`, `LOCKED`, `CORRUPT_REPOSITORY`, `PATH_OUTSIDE_WORKSPACE`, `IO_ERROR`, etc.).
- `models/versionControlModels.ts` — Typed commit, branch, status, diff, verification, and capability models.
- `interfaces/versionControlService.ts` — Stable contract across clients.
- `adapters/miniGitAdapter.ts` — Validates workspace paths, blocks path traversal (`..`, absolute paths, null bytes), validates branch names, commit messages, and authors before delegating to `MiniGitDriver`.
- `adapters/unavailableAdapter.ts` — Explicit degraded-mode adapter for standalone browser mode or environments without native MiniGit binaries.
- `migrations/legacyMigration.ts` — Deterministic, idempotent, dry-run-capable planner (`planLegacySnippetMigration`) mapping legacy `snippets.json` entries to `snippets/<stable-id>.md` with a SHA-256 manifest hash.

## Current Integration Status

The native MiniGit repository (`https://github.com/sagarkrjha/minigit`) is **not yet linked** in this workspace. No C API signatures or native bindings are assumed or fabricated. Once MiniGit is checked out and built, implement `MiniGitDriver` against the verified public SDK / C API and inject it into `MiniGitAdapter`.
