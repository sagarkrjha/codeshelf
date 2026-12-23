import { app, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { Snippet, CodeShelfConfig } from '@codeshelf/shared';
import { validateConfig } from '@codeshelf/shared';
import { IPC_CHANNELS } from '../constants';
import {
  readSnippetsFromFile,
  writeSnippetsToFile,
  readConfigFile,
  writeConfigFile,
} from '../services/storageService';
import {
  checkForUpdates,
  downloadUpdateFile,
  quitAndInstallUpdate,
} from '../services/updateService';

function isTrustedSender(event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent): boolean {
  const url = event.senderFrame?.url || '';
  if (!url) return false;
  if (url.startsWith('file://')) return true;
  try {
    const parsed = new URL(url);
    return parsed.origin === 'http://localhost:5173';
  } catch {
    return false;
  }
}

export function registerIpcHandlers(): void {
  // Synchronous Snippets Handlers
  ipcMain.on(IPC_CHANNELS.GET_SNIPPETS_SYNC, (event) => {
    event.returnValue = readSnippetsFromFile();
  });

  ipcMain.on(IPC_CHANNELS.SAVE_SNIPPETS_SYNC, (event, snippets: Snippet[]) => {
    if (!Array.isArray(snippets)) {
      event.returnValue = false;
      return;
    }
    event.returnValue = writeSnippetsToFile(snippets);
  });

  // Asynchronous Snippets Handlers
  ipcMain.handle(IPC_CHANNELS.GET_SNIPPETS, async () => {
    return readSnippetsFromFile();
  });

  ipcMain.handle(IPC_CHANNELS.SAVE_SNIPPETS, async (_event, snippets: Snippet[]) => {
    if (!Array.isArray(snippets)) {
      return false;
    }
    return writeSnippetsToFile(snippets);
  });

  // Synchronous Config Handlers
  ipcMain.on(IPC_CHANNELS.GET_CONFIG_SYNC, (event) => {
    event.returnValue = readConfigFile();
  });

  ipcMain.on(IPC_CHANNELS.SAVE_CONFIG_SYNC, (event, config: Partial<CodeShelfConfig>) => {
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      event.returnValue = false;
      return;
    }
    event.returnValue = writeConfigFile(validateConfig(config));
  });

  // Asynchronous Config Handlers
  ipcMain.handle(IPC_CHANNELS.GET_CONFIG, async () => {
    return readConfigFile();
  });

  ipcMain.handle(IPC_CHANNELS.SAVE_CONFIG, async (_event, config: Partial<CodeShelfConfig>) => {
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      return false;
    }
    return writeConfigFile(validateConfig(config));
  });

  // App & Updates Handlers
  ipcMain.handle(IPC_CHANNELS.GET_APP_VERSION, () => {
    return app.getVersion() || '0.1.0';
  });

  ipcMain.handle(IPC_CHANNELS.CHECK_FOR_UPDATES, async () => {
    const version = app.getVersion() || '0.1.0';
    return checkForUpdates(version);
  });

  // External URLs
  ipcMain.handle(IPC_CHANNELS.OPEN_EXTERNAL_URL, async (event, rawUrl: string) => {
    if (!isTrustedSender(event)) return false;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        await shell.openExternal(parsed.href);
        return true;
      }
    } catch (err) {
      console.warn('[CodeShelf Desktop] Failed to open external URL:', rawUrl, err);
    }
    return false;
  });

  // Update Download & Install
  ipcMain.handle(IPC_CHANNELS.DOWNLOAD_UPDATE_FILE, async (event, url: string, fileName?: string) => {
    if (!isTrustedSender(event)) {
      throw new Error('Untrusted IPC sender rejected.');
    }
    return downloadUpdateFile(url, fileName, (progress) => {
      if (!event.sender.isDestroyed()) {
        event.sender.send(IPC_CHANNELS.DOWNLOAD_PROGRESS, progress);
      }
    });
  });

  function resolveDownloadTarget(filePath?: string): string | null {
    if (!filePath || typeof filePath !== 'string' || !fs.existsSync(filePath)) {
      return null;
    }
    const downloadsDir = fs.realpathSync(path.resolve(app.getPath('downloads')));
    const resolvedTarget = fs.realpathSync(path.resolve(filePath));
    const rel = path.relative(downloadsDir, resolvedTarget);
    if (rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel)) {
      return resolvedTarget;
    }
    return null;
  }

  ipcMain.handle(IPC_CHANNELS.LAUNCH_INSTALLER, async (event, filePath: string) => {
    if (!isTrustedSender(event)) return false;
    const resolvedTarget = resolveDownloadTarget(filePath);
    if (resolvedTarget) {
      await shell.openPath(resolvedTarget);
      return true;
    }
    return false;
  });

  ipcMain.handle(IPC_CHANNELS.QUIT_AND_INSTALL_UPDATE, async (event, filePath?: string) => {
    if (!isTrustedSender(event)) return false;
    const resolvedTarget = resolveDownloadTarget(filePath);
    if (resolvedTarget) {
      return quitAndInstallUpdate(resolvedTarget);
    }
    return false;
  });
}

