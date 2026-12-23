# CodeShelf — Issue Scan & TODO

> Latest static scan across `apps/` and `packages/` (excluding `node_modules` and `dist`).

## Open Issues

_None — all high- and medium-priority issues are resolved._

---

## Security Vulnerabilities (Static Scan)

### High Severity

- [x] **Unsanitized HTML in `dangerouslySetInnerHTML` (XSS risk)** — Added strict allowlist sanitizer [sanitizeHtml.ts](./apps/web/src/shared/sanitizeHtml.ts) and wrapped both [MarkdownViewer.tsx](./apps/web/src/features/snippets/components/MarkdownViewer.tsx#L199) and [UpdateModal.tsx](./apps/web/src/features/updates/components/UpdateModal.tsx#L322)
  - **Sources**:
    - [MarkdownViewer.tsx](./apps/web/src/features/snippets/components/MarkdownViewer.tsx#L198)
    - [UpdateModal.tsx](./apps/web/src/features/updates/components/UpdateModal.tsx#L321)
  - **Issue**: Rendered Markdown HTML (including GitHub release notes in `UpdateModal.tsx` and user/imported snippet content in `MarkdownViewer.tsx`) is injected directly via `dangerouslySetInnerHTML` without HTML sanitization (e.g., `DOMPurify`).
  - **Fix**: Sanitize all HTML output with `DOMPurify.sanitize(...)` (or equivalent strict allowlist sanitizer) before passing to `dangerouslySetInnerHTML`.

### Medium Severity

- [x] **Path prefix bypass in Electron installer IPC handlers** — Added `resolveDownloadTarget` using `fs.realpathSync` and `path.relative` in [registerIpcHandlers.ts](./apps/desktop/electron/ipc/registerIpcHandlers.ts)
  - **Sources**:
    - [registerIpcHandlers.ts](./apps/desktop/electron/ipc/registerIpcHandlers.ts#L107) (`LAUNCH_INSTALLER`)
    - [registerIpcHandlers.ts](./apps/desktop/electron/ipc/registerIpcHandlers.ts#L120) (`QUIT_AND_INSTALL_UPDATE`)
  - **Issue**: `resolvedTarget.startsWith(downloadsDir)` lacks a trailing `path.sep` check, so a sibling directory sharing the same prefix (e.g. `DownloadsEvil/...`) passes the containment check.
  - **Fix**: Use `resolvedTarget.startsWith(downloadsDir + path.sep)` (or check `const rel = path.relative(downloadsDir, resolvedTarget)` is non-empty, does not start with `'..'`, and is not absolute) and consider resolving symlinks with `fs.realpathSync`.

- [x] **Untyped/unvalidated `spawn` target metadata in auto-updater** — Added `ALLOWED_INSTALLER_EXTENSIONS` per-platform allowlist, `fs.realpathSync`, and `isFile()` checks in [updateService.ts](./apps/desktop/electron/services/updateService.ts) (checksum verification still recommended when release metadata provides hashes)
  - **Source**: [updateService.ts](./apps/desktop/electron/services/updateService.ts#L188-L217)
  - **Issue**: `quitAndInstallUpdate` launches `resolvedTarget` directly via `child_process.spawn` without verifying file extension/type or cryptographic integrity (checksum/signature) of the downloaded update artifact.
  - **Fix**: Restrict allowed installer extensions per platform, verify SHA-256 checksum against release metadata when available, and check the resolved real path stays inside `downloadsDir`.

### Positive Security Findings (Already Hardened)

- Electron BrowserWindow enforces `nodeIntegration: false` and `contextIsolation: true` ([windowManager.ts](./apps/desktop/electron/window/windowManager.ts#L33-L34)).
- No uses of `eval()`, `new Function()`, `innerHTML`, `outerHTML`, or `document.write()` across `apps/` and `packages/`.
- Gemini API keys are explicitly stripped before writing to `localStorage` and purged on load in [configStorage.ts](./apps/web/src/features/storage/configStorage.ts).

---

## Applicable Design Patterns

> Patterns that fit the current CodeShelf architecture across `apps/` and `packages/`.

- [x] **Strategy Pattern** — Defined `StorageStrategy<T>` interface and `readFromStrategies` resolver in [storageAdapter.ts](./apps/web/src/features/storage/storageAdapter.ts) for interchangeable storage backends
- [x] **Adapter Pattern** — Wrapped platform-specific APIs behind typed adapters: `queryDirPermission` in [fileSystemStorage.ts](./apps/web/src/features/storage/fileSystemStorage.ts) (reused by [useFileSystemStorage.ts](./apps/web/src/features/storage/hooks/useFileSystemStorage.ts)) and Vite HMR / `BroadcastChannel` wrappers in [storageEvents.ts](./apps/web/src/features/storage/storageEvents.ts)
- [x] **Observer / Pub-Sub Pattern** — Unified HMR + `BroadcastChannel` listener setup via [storageEvents.ts](./apps/web/src/features/storage/storageEvents.ts) (`subscribeToHmrEvent`, `subscribeToBroadcastMessage`), used by both [storage.ts](./apps/web/src/features/storage/storage.ts) and [configStorage.ts](./apps/web/src/features/storage/configStorage.ts)
- [x] **Repository Pattern** — Added typed `SnippetRepository` interface and `snippetRepository` facade in [snippetRepository.ts](./apps/web/src/features/storage/snippetRepository.ts) isolating snippet CRUD from cache/persistence mechanics
- [x] **Factory / Template Method Pattern** — Replaced `if/else` template branching with `SNIPPET_TEMPLATE_FACTORY` registry in [snippetMarkdownHelpers.ts](./apps/web/src/features/snippets/components/snippetMarkdownHelpers.ts)
- [x] **Compound Component / Container-Presentational Pattern** — Decomposed `Sidebar.tsx` (`SidebarExplorerTab`, `SidebarSearchTab`, `SidebarTagsTab`, `SidebarSettingsTab`), `SettingsModal.tsx` (`SettingsEditorSection`), and `SnippetModal.tsx` (`SnippetEditorToolbar`, `SnippetModalPreview`) into container + presentational subcomponents
- [x] **Custom Hook Pattern (Facade)** — Added [useMarkdownFormatting.ts](./apps/web/src/features/snippets/hooks/useMarkdownFormatting.ts) facade hook encapsulating markdown formatting commands and `Ctrl/Cmd+B`/`I` shortcuts
- [x] **Command Pattern** — Added typed `MarkdownCommand` union and `MARKDOWN_COMMANDS` registry in [markdownCommands.ts](./apps/web/src/features/snippets/components/markdownCommands.ts)
- [x] **Pipeline / Chain of Responsibility Pattern** — Formalized explanation normalization chain (`EXPLANATION_NORMALIZERS` + `runFirstMatch`) in [autofillNormalize.ts](./packages/shared/src/features/ai/autofillNormalize.ts)
- [x] **Validator / Schema Guard Pattern** — Shared strict runtime validators (`validateConfig`, `validateCreateSnippetInput`, `validateSnippet`) across web, desktop, and VS Code with zero `as any` casts

---

## Completed

- [x] **Remove leaked `visibilitychange` event listener in `subscribeToSnippetChanges`** — [storage.ts](./apps/web/src/features/storage/storage.ts#L329-L339)
- [x] **Use `crypto.randomUUID()` or collision-safe IDs in `addSnippet`** — [storage.ts](./apps/web/src/features/storage/storage.ts#L352-L355)
- [x] **Persist `customCategories` / `customTags` deletion via `replaceCustomArrays` option** — [config.ts](./packages/shared/src/features/config/config.ts#L204-L246)
- [x] **Sync `GeminiApiKeyModal` state on open & clean up `setTimeout` on unmount** — [GeminiApiKeyModal.tsx](./apps/web/src/features/ai/components/GeminiApiKeyModal.tsx#L35-L50)
- [x] **Surface `saveLocalConfig` / `saveLocalSnippets` fetch errors with `console.warn`** — [storage.ts](./apps/web/src/features/storage/storage.ts)
- [x] **Unify duplicate color tokens between `@theme` and `:root`** — [styles.css](./apps/web/src/styles.css#L4-L16)
- [x] **Apply `editor.fontSize`, `editor.fontFamily`, `editor.tabSize`, `editor.wordWrap` via CSS custom properties** — [appearance.ts](./apps/web/src/features/settings/appearance.ts)
- [x] **Extract `SidebarSettingsTab.tsx` and `SidebarTagsTab.tsx` from `Sidebar.tsx`**
- [x] **Improve `AUTOFILL_SYSTEM_PROMPT` for structured Markdown explanations** — [autofill.ts](./packages/shared/src/features/ai/autofill.ts#L78-L122)
- [x] **Desktop (`apps/desktop/electron`): Replace 5 silent empty `catch {}` blocks with `console.warn` and remove redundant `catch { throw }` wrapper** — [registerIpcHandlers.ts](./apps/desktop/electron/ipc/registerIpcHandlers.ts#L87), [storageService.ts](./apps/desktop/electron/services/storageService.ts#L115-L126), [updateService.ts](./apps/desktop/electron/services/updateService.ts#L178-L214), [windowManager.ts](./apps/desktop/electron/window/windowManager.ts#L108-L116)
- [x] **VS Code (`apps/vscode/src`): Add explicit GitHub release types and replace 6 silent empty `catch {}` blocks with `console.warn`** — [updateChecker.ts](./apps/vscode/src/features/updates/updateChecker.ts#L28-L157), [storage.ts](./apps/vscode/src/shared/storage.ts#L84-L116) (skipped `aiCommands.ts` per permission denial)
- [x] **Audit and eliminate silent empty `catch {}` blocks** — replaced empty catches with `console.warn` in [storage.ts](./apps/web/src/features/storage/storage.ts), [useLayoutState.ts](./apps/web/src/features/layout/hooks/useLayoutState.ts), [viteStorageSyncPlugin.ts](./apps/web/viteStorageSyncPlugin.ts), [fileSystemStorage.ts](./apps/web/src/features/storage/fileSystemStorage.ts), and [VersionHistoryModal.tsx](./apps/web/src/features/snippets/components/VersionHistoryModal.tsx)
- [x] **Reduce `as any` type assertions (`34` occurrences → `0`)** — replaced with proper types and narrowing across `apps/` and `packages/`
- [x] **Use dynamic `AiAutofillExplanation` structure directly in `SnippetModal.tsx`** — removed legacy `{ what, why, when, how }` fallback cast ([SnippetModal.tsx](./apps/web/src/features/snippets/components/SnippetModal.tsx#L603-L617))
- [x] **Extract `SidebarSearchTab.tsx` and `SidebarExplorerTab.tsx` from `Sidebar.tsx`** (`1,031` → `461` lines)
- [x] **Extract `SettingsEditorSection.tsx` from `SettingsModal.tsx`** (`541` → `436` lines)
- [x] **Extract `myers.ts` from `diff.ts`** (`666` → `265` lines; 72/72 tests pass)
- [x] **Extract `codeBlocks.ts` from `markdown.ts`** (`724` → `427` lines; 72/72 tests pass)
- [x] **Extract `configStorage.ts` from `storage.ts`** (`757` → `426` lines; re-exports preserved)
- [x] **Extract `autofillNormalize.ts` from `autofill.ts`** (`895` → `458` lines; `autofillNormalize.ts` is `463` lines; re-exports preserved; 72/72 tests pass)
- [x] **Extract `SnippetEditorToolbar.tsx` from `SnippetModal.tsx`** (`1,309` → `1,089` lines)
- [x] **Extract `snippetMarkdownHelpers.ts` from `SnippetModal.tsx` & clean up unused imports** (`1,089` → `948` lines; all 4 packages typecheck)
- [x] **Move `getSnippetTemplateByType` into `snippetMarkdownHelpers.ts`** (`SnippetModal.tsx`: `948` → `891` lines)
- [x] **Extract `SnippetModalPreview.tsx` from `SnippetModal.tsx`** (`891` → `854` lines; `1,309` → `854` total)
- [x] **Extract `SnippetMetadataBar.tsx` and wire `useMarkdownFormatting` into `SnippetModal.tsx`** (`854` → `778` lines; `1,309` → `778` total)
- [x] **Extract `resolveGeminiConfig` & `generateSnippetCommitNote` into `useSnippetAiActions.ts`** (`SnippetModal.tsx`: `778` → `760` lines; `1,309` → `760` total)
- [x] **Split all 7 oversized components & modules (>500 lines)** — `SnippetModal.tsx` (`1,309` → `472`), `Sidebar.tsx` (`1,031` → `461`), `autofill.ts` (`895` → `458`), `storage.ts` (`757` → `426`), `markdown.ts` (`724` → `427`), `diff.ts` (`666` → `265`), `SettingsModal.tsx` (`541` → `436`)
- [x] **Run `pnpm typecheck` and `pnpm test`** (all 4 packages typecheck, 72/72 tests pass)
