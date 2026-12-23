# Changelog

All notable changes to the **CodeShelf** project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.1] - 2026-12-23

### Security
- **IPC Config Validation**: Added `validateConfig` and non-object/array checks on `SAVE_CONFIG_SYNC` and `SAVE_CONFIG` in `apps/desktop/electron/ipc/registerIpcHandlers.ts`.
- **Safe Preload Config Fallback**: Replaced `null as unknown as CodeShelfConfig` with `{ ...DEFAULT_CODESHELF_CONFIG }` in `apps/desktop/electron/preload.ts`.
- **Security Documentation**: Added `docs/SECURITY.md`.

### Fixed
- **Storage Atomic Write Safety (Desktop & VS Code)**: Removed `fs.unlinkSync` before `fs.renameSync`, removed unsafe direct `fs.writeFileSync` overwrite fallback, removed synchronous busy-wait spin loops, and logged `fsyncSync` warnings in `apps/desktop/electron/services/storageService.ts` and `apps/vscode/src/shared/storage.ts`.

### Added
- **Version-Control Abstraction Boundary**: Added `packages/shared/src/version-control/` (`VersionControlService`, `VersionControlError`, `UnavailableVersionControlAdapter`, validating `MiniGitAdapter`, and idempotent `planLegacySnippetMigration`) with unit tests (`76/76` passing) and docs (`docs/VERSION-CONTROL.md`, `docs/MIGRATION.md`).

## [0.4.0] - 2026-12-23

### Security
- **HTML Sanitization for Rendered Markdown (`sanitizeHtml.ts`)**: Added a zero-dependency `DOMParser` allowlist sanitizer and wrapped both `dangerouslySetInnerHTML` sinks (`MarkdownViewer.tsx` and `UpdateModal.tsx`).
- **Desktop Installer Path Containment**: Added `resolveDownloadTarget` in `apps/desktop/electron/ipc/registerIpcHandlers.ts` using `fs.realpathSync` and `path.relative` to eliminate the `startsWith(downloadsDir)` path prefix bypass.
- **Auto-Updater Installer Allowlist**: Added per-platform `ALLOWED_INSTALLER_EXTENSIONS`, `fs.realpathSync`, and `isFile()` validation in `apps/desktop/electron/services/updateService.ts` before spawning update installers.

### Refactored
- **Modularized All Oversized Files (<500 lines)**:
  - `SnippetModal.tsx` (`1,309` → `472` lines): Extracted `SnippetEditorToolbar.tsx`, `snippetMarkdownHelpers.ts`, `SnippetModalPreview.tsx`, `SnippetMetadataBar.tsx`, `useMarkdownFormatting.ts`, and `useSnippetAiActions.ts`.
  - `Sidebar.tsx` (`1,031` → `461` lines): Extracted `SidebarExplorerTab.tsx` and `SidebarSearchTab.tsx`.
  - `autofill.ts` (`895` → `458` lines): Extracted `autofillNormalize.ts`.
  - `storage.ts` (`757` → `426` lines): Extracted `configStorage.ts` and `storageEvents.ts`.
  - `markdown.ts` (`724` → `427` lines): Extracted `codeBlocks.ts`.
  - `diff.ts` (`666` → `265` lines): Extracted `myers.ts`.
  - `SettingsModal.tsx` (`541` → `436` lines): Extracted `SettingsEditorSection.tsx`.
- **Design Patterns**: Introduced `StorageStrategy<T>` (`storageAdapter.ts`), `queryDirPermission` adapter, `storageEvents.ts` Pub-Sub helpers, `snippetRepository.ts`, `SNIPPET_TEMPLATE_FACTORY`, `MARKDOWN_COMMANDS`, `EXPLANATION_NORMALIZERS` pipeline, and `useMarkdownFormatting` facade hook.
- **Strict TypeScript Cleanup**: Eliminated all `34` `as any` assertions across `apps/` and `packages/` and removed the legacy `{ what, why, when, how }` fallback cast in `SnippetModal.tsx`.

## [0.3.6] - 2026-10-16

### Fixed
- **Atomic Persistence & Durability Barrier (`fsyncSync`)**:
  - Enforced synchronous durability flushing (`fs.fsyncSync(fd)`) on temporary sibling files before initiating atomic directory swap across Desktop and VS Code extension storage routines, guaranteeing physical durability across power loss.
  - Implemented exponential backoff retry loop (`[10ms, 25ms, 50ms]`) with proactive target unlinking on Windows to recover gracefully from transient file lock contention (`EBUSY`, `EPERM`, `EACCES`) caused by indexers, antivirus scanners, or editor language servers.
  - Added guaranteed unlinking and cleanup of transient `.tmp` sibling buffers on unexpected write failures.

### Documentation
- Updated `docs/STORAGE.md` with sequence flow, durability barriers, and the Windows exponential backoff file lock recovery loop.

## [0.3.5] - 2026-10-15

### Performance
- **Optimized Myers Difference Engine (`@codeshelf/shared/features/diff`)**:
  - **Integer Line Interning**: Mapped all unique lines in `oldLines` and `newLines` to dense 32-bit integer IDs via `Map<string, number>`, passing `Int32Array` buffers down through recursion so snake equality comparisons operate on primitive Int32 values in V8 registers instead of string pointer dereferences.
  - **Hot Loop Overhead & Work Budget Hoisting**: Hoisted `consumeWork(budget)` checks outside the inner diagonal snake matching loops in both `compactMyers` and bidirectional `bisect`, eliminating redundant function call overhead and preventing premature budget exhaustion during long contiguous matching runs.
  - **Scratch Buffer Reuse in Bidirectional Bisect**: Pre-allocated shared `DiffBuffers` (`forward` and `reverse` `Int32Array` buffers sized to `2 * (n + m) + 3`) once at `myersDiff` entry and reused them across recursive bisection branches, wiping only active slices per call.
  - **Preserved Exact Invariants**: Retained fast common prefix and suffix pruning, forward-order trailing common suffix reconstruction, synchronized 1-indexed line numbers (`oldLineNumber` & `newLineNumber`), and bounded-work fallback semantics (`emitReplacement`).

## [0.3.4] - 2026-10-15

### Fixed
- **Myers Diff Engine Common Suffix Order & Line Numbers**:
  - Corrected trailing common suffix preservation in `diffRange` to append lines in natural forward sequence with synchronized 1-indexed line numbers.
  - Added unit test suite verifying common suffix order, line numbers, and SES reconstruction.
- **Strict TypeScript Compliance (`noUncheckedIndexedAccess`)**:
  - Hardened typed array frontier accesses and string array indexing across `compactMyers` and `bisect` in `@codeshelf/shared/features/diff`.
  - Configured compiler options in `packages/shared/tsconfig.json` to prevent type resolution conflicts.
- **Desktop Build Script Dependency**:
  - Added `@codeshelf/shared` build prerequisite to `build:electron` in `apps/desktop` to guarantee `./dist/index.js` exists before bundling.

## [0.3.3] - 2026-10-07

### Added
- **Technical Documentation Overhaul**:
  - Reorganized and expanded technical documentation under `docs/` (`ARCHITECTURE.md`, `INSTALLATION.md`, `USAGE.md`, `SEARCH.md`, `STORAGE.md`, `EXTENSION.md`, `CROSS-PLATFORM.md`, `RELEASES.md`, `DEVELOPMENT.md`).
  - Added dedicated guides for search pipeline tokenization/ranking, filesystem atomic write guarantees, and cross-platform capabilities.

### Changed
- Standardized documentation naming and relative navigation across all workspace guides.
- Clarified performance benchmarks as reproducible local measurements rather than static guarantees.

## [0.3.2] - 2026-10-04

### Added
- **First-Class Folder Concept Across Domain Models**:
  - Added `folder` property across `Snippet`, `CreateSnippetInput`, `UpdateSnippetInput`, and `SnippetFilter`.
  - Added `folder:` search query syntax to support explicit folder filtering in the search engine alongside `domain:`, `tag:`, and `lang:`.
  - Synced `folder` in Markdown serialization and YAML frontmatter import/export.
- **Centralized Taxonomy & Normalization Utilities**:
  - Exported standard typed utilities `normalizeTechnology(val)`, `normalizeLanguage(val)`, and `normalizeExtension(val)` in `@codeshelf/shared`.
  - Added unit test suite covering uppercase, lowercase, mixed-case, and extension variations (e.g. `.ts`, `.TS`, `tS`, `cpp`, `C++`, `.CPP`).
- **Comprehensive System Architecture Specification**:
  - Published [`ARCHITECTURE.md`](ARCHITECTURE.md) documenting core data flow, Myers diff engine, storage isolation, and client security boundaries.

### Fixed
- **Atomic File Writes for Zero Data Corruption**:
  - Implemented atomic writes via temporary sibling files (`.tmp`) and atomic file renaming in Electron `storageService.ts` and VS Code `storage.ts`.
  - Resolved race condition where deleted snippets reappeared in the VS Code extension by adding a `skipMerge` option to `saveSnippets`.
- **Desktop Electron Security Hardening**:
  - Enforced single-instance application lock (`app.requestSingleInstanceLock()`) with automated second-instance window focusing.
  - Implemented `will-navigate` interception to keep local execution inside the app and route external links securely through `shell.openExternal`.
  - Restricted `LAUNCH_INSTALLER` IPC handler to only launch verified executables inside the user's Downloads directory.
- **VS Code Extension Data Normalization**:
  - Routed captured and AI-generated snippets in VS Code through canonical language and technology normalization utilities before persisting.
  - Enriched QuickPick search results with folders, languages, and tags.
- **Export & Backup Typo Corrections**:
  - Fixed file extension on Git sync manifest downloads (`.json` instead of truncated `on`).
  - Fixed file extension labels and filters for compressed backups (`.json.gz` and `.json`).

---

## [0.3.1] - 2026-10-03

### Fixed
- **Electron Dynamic Require of `child_process` During Load**:
  - Excluded `@google/genai` (and transitively `google-auth-library` CommonJS dependencies) from the Electron bundle via `--external:@google/genai`.
  - Added ESM module path compatibility helpers (`__filename` and `__dirname`) across window management modules in the desktop app.
- **Desktop Blank Screen On Startup**:
  - Set relative base URL (`base: './'`) in Vite configuration to ensure bundled scripts and CSS resolve correctly under the Chromium `file://` protocol.
  - Enhanced window loading path resolution to reliably discover `dist/index.html` across packaged and unbundled environments.
- **Snippet Deletion Persistence Across Storage Backends**:
  - Fixed issue where deleted snippets were re-merged and resurrected from disk by removing redundant union-merging on user delete saves across desktop (`main.ts` / `storageService.ts`), web dev server (`viteStorageSyncPlugin.ts`), and browser File System Access API (`fileSystemStorage.ts`).
  - Corrected `subscribeToSnippetChanges` to accept authoritative incoming updates without resurrecting deleted snippets.
- **Editor Caret Jitter and Blinking in Snippet Edit Modal**:
  - Stabilized `SnippetModal` state synchronization to prevent background re-renders and frontmatter parsing from wiping active editor input or jumping caret position while typing.
  - Added explicit high-contrast caret styling (`caret-blue-400`).

### Changed
- **Electron Architecture Refactor**:
  - Modularized Electron main process into dedicated services (`constants`, `storageService`, `updateService`, `watcherService`, `registerIpcHandlers`, and `windowManager`).
  - Added direct workstation routing for desktop application to skip unnecessary landing screens.
- **Workflows & Release Automation**:
  - Updated `ci.yml` with `workflow_dispatch` trigger.
  - Updated `release.yml` with version `v0.3.1` defaults and manual trigger support for cross-platform desktop installers (Windows, macOS, Linux) and VS Code extension.

---

## [0.3.0] - 2026-10-02

### Added
- **Native File System Storage for Web App**:
  - Implemented File System Access API adapter (`fileSystemStorage.ts`) to persist snippets directly in `.codeshelf/snippets.json` and configuration in `.codeshelf/config.json` on the user's device.
  - Added folder connection banner (`FolderConnectBanner.tsx`) and hook (`useFileSystemStorage.ts`) with persistent directory handle management in IndexedDB across reloads.
  - Real-time multi-tab synchronization via `BroadcastChannel` with an in-memory cache layer.

### Changed
- **Eliminated localStorage and globalState Storage**:
  - Web: Removed all `localStorage` usage for snippets and config data; everything lives in the `.codeshelf/` file system directory on the user's device.
  - VS Code Extension: Removed VS Code `globalState` fallback; snippets and configuration read and write directly to `~/.codeshelf/snippets.json` and `~/.codeshelf/config.json`.
  - Desktop App: Verified and maintained direct file persistence to `~/.codeshelf/` with external file watcher.

---

## [0.2.2] - 2026-10-02

### Added
- **Cross-Platform Desktop Distribution**: Automated release packaging for:
  - Windows: NSIS Setup Wizard (`.exe`) and Portable (`.exe`)
  - macOS: DMG bundle (`.dmg`) and Zip archive
  - Linux: Debian/Ubuntu package (`.deb`) and AppImage (`.AppImage`)
- **Visual Studio Code Extension Publishing**:
  - Direct VSIX package bundling (`codeshelf-0.2.2.vsix`) attached to GitHub Releases.
  - Automated continuous publishing workflows for VS Code Marketplace and Open VSX Registry.
- **Language-Agnostic What/Why/When/How AI Autofill**:
  - Integrated `@google/genai` with `gemini-3.8-flash` in `@codeshelf/shared`.
  - Generates structured, agnostic usage guides with What, Why, When, and How markdown sections.
  - Automatic migration fallback for older or deprecated model configurations.
- **AI-Powered Commit Message Generation**:
  - Contextual conventional commit messages generated from staged code changes and diffs.
- **Optimistic GitHub Actions Workflows**:
  - Concurrent cancellation on new pushes for pull requests and branch builds.
  - Multi-platform matrix build across `windows-latest`, `macos-latest`, and `ubuntu-latest`.

### Fixed
- **Debian Packaging Requirements**:
  - Specified author contact email and package maintainer configuration required by `electron-builder` and `fpm` for Linux `.deb` packaging.
- **Repository Metadata**:
  - Configured repository URL and GitHub publishing provider across `apps/desktop` and monorepo manifests.
- **TypeScript Module Resolution**:
  - Updated `apps/vscode` `tsconfig.json` to use `moduleResolution: Bundler` and explicit `QuickPickItem` mappings.

---

## [0.2.0] - 2026-10-02

### Added
- **Monorepo Architecture with pnpm**:
  - Multi-workspace setup under `apps/` (`web`, `desktop`, `vscode`) and `packages/` (`shared`).
- **Core Knowledge Engine (`@codeshelf/shared`)**:
  - Portable Markdown serialization and parsing with YAML frontmatter.
  - Myers / LCS line-by-line visual diffing engine with addition/deletion indicators.
  - Multi-dimensional similarity scoring for contextual snippet recommendations.
  - Bidirectional local-first file synchronization (`~/.codeshelf/snippets.json`).
- **Web & Desktop User Interface**:
  - Full snippet CRUD workspace with multi-tab layout, search prefix parsing (`lang:`, `tag:`, `domain:`), and filter modal.
  - Version history modal with interactive visual diff and one-click rollback.
  - Secure Electron IPC bridge for persistent desktop filesystem storage.
- **VS Code Integration**:
  - Global capture shortcuts (`Ctrl+Alt+S` / `Cmd+Alt+S`) with prefilled heuristic metadata.
  - Interactive Command Palette snippet search with live preview modal (`Ctrl+Alt+F` / `Cmd+Alt+F`).
  - Snippet insertion directly at cursor position (`Ctrl+Alt+I` / `Cmd+Alt+I`).
  - TreeView explorer in the Activity Bar for snippet navigation by taxonomy.

---

## [0.1.0] - 2026-10-01

### Added
- Initial project prototype and foundation for developer snippet management.
- Basic Electron desktop shell with dark mode styling and syntax highlighting.
