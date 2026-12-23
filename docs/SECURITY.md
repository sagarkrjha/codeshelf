# Security Architecture

## Electron Process Isolation

- `nodeIntegration: false` and `contextIsolation: true` are enforced on `BrowserWindow` (`apps/desktop/electron/window/windowManager.ts`).
- `preload.ts` exposes only the explicit `codeshelfApi` surface via `contextBridge.exposeInMainWorld` (no unrestricted `ipcRenderer` exposure).
- `sandbox: true` should be verified against the bundled preload script before enabling in production releases.

## IPC Validation & Filesystem Boundaries

- `SAVE_CONFIG` and `SAVE_CONFIG_SYNC` validate incoming objects with `validateConfig` (`@codeshelf/shared`).
- `OPEN_EXTERNAL_URL`, `will-navigate`, and `setWindowOpenHandler` restrict external URLs to `http:` and `https:`.
- `LAUNCH_INSTALLER` and `QUIT_AND_INSTALL_UPDATE` validate targets via `resolveDownloadTarget` (`fs.realpathSync` + `path.relative` inside the user's Downloads directory).
- `quitAndInstallUpdate` enforces a per-platform `ALLOWED_INSTALLER_EXTENSIONS` allowlist and `isFile()` check prior to spawning.

## XSS & Rendering Safety

- All HTML rendered via `dangerouslySetInnerHTML` (`MarkdownViewer.tsx`, `UpdateModal.tsx`) is passed through `DOMPurify.sanitize(...)` via `apps/web/src/shared/sanitizeHtml.ts`.
- Electron `BrowserWindow` enforces `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, and a `Content-Security-Policy` header.
- Vite storage endpoints (`/api/storage/snippets` and `/api/storage/config`) enforce loopback-only `Host`/`Origin` checks (`403`), a 10 MB payload limit (`413`), and strip `geminiApiKey` from `GET`/`POST` responses and WebSocket broadcasts.
- Desktop and VS Code coordinate writes via atomic `.lock` files (`O_CREAT | O_EXCL` with 10s stale-lock recovery) and never unlink the sole valid destination file before `renameSync`.

## Credential Handling

- Gemini API keys are stripped from `localStorage` and purged on load in `apps/web/src/features/storage/configStorage.ts`.
- Desktop `config.json` permissions are restricted to `0o600` on POSIX platforms.
