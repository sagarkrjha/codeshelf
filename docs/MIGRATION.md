# Legacy Storage Migration Guide

This guide describes how to migrate legacy CodeShelf `snippets.json` storage to the file-per-snippet layout used by the `VersionControlService` / MiniGit architecture.

## Target Workspace Layout

```
.codeshelf/
  config.json
  snippets/
    <stable-snippet-id>.md
  .minigit/          # Created once native MiniGit driver is wired
```

## Migration Planner (`planLegacySnippetMigration`)

Located at `packages/shared/src/version-control/migrations/legacyMigration.ts`.

1. **Dry-run by default**: `planLegacySnippetMigration(rawInput, { dryRun: true })` never modifies disk.
2. **Validation**: Rejects non-array payloads, non-object entries, missing/blank IDs, missing/blank titles, duplicate IDs, and unsafe filesystem IDs.
3. **Deterministic serialization**: Converts each valid snippet via `serializeSnippetToMarkdown`, sorts artifacts by `relativePath`, and computes a SHA-256 `backupManifestHash`.
4. **Idempotency**: Running the planner repeatedly on the same input produces identical artifacts and `backupManifestHash`.

## Safe Cutover Procedure

1. Back up the original `.codeshelf/snippets.json` before writing any migrated files.
2. Run `planLegacySnippetMigration(parsed, { dryRun: true })` and inspect `issues`.
3. Write the generated `snippets/<id>.md` files only after confirming `backupManifestHash`.
4. Initialize MiniGit in `.codeshelf/` and commit the migrated tree (once the native `MiniGitDriver` is implemented).
5. Keep the original `snippets.json` backup intact until commit verification succeeds.

## Rollback

If migration or verification fails, remove the newly generated `snippets/*.md` files (and `.minigit/` if created) and restore from the original `.codeshelf/snippets.json` backup.
