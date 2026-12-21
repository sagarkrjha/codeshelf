import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import type { Snippet, CodeShelfConfig } from '@codeshelf/shared';
import {
  SEED_SNIPPETS,
  CODESHELF_DIR_NAME,
  CODESHELF_PRIMARY_SNIPPET_FILENAME,
  CODESHELF_CONFIG_FILENAME,
  DEFAULT_CODESHELF_CONFIG,
  validateConfig,
  mergeConfig,
  mergeSnippets,
} from '@codeshelf/shared';

export const CODESHELF_DIR = path.join(os.homedir(), CODESHELF_DIR_NAME);
export const PRIMARY_SNIPPETS_FILE = path.join(CODESHELF_DIR, CODESHELF_PRIMARY_SNIPPET_FILENAME);
export const SNIPPETS_FILE = PRIMARY_SNIPPETS_FILE;
export const CONFIG_FILE = path.join(CODESHELF_DIR, CODESHELF_CONFIG_FILENAME);

export function ensureDirExists(dirPath: string) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export class SnippetsStorage {
  private lastKnownFileContent = '';
  private lastKnownConfigContent = '';

  constructor(_context?: vscode.ExtensionContext) {}

  public getSnippets = (): Snippet[] => {
    try {
      if (fs.existsSync(PRIMARY_SNIPPETS_FILE)) {
        const raw = fs.readFileSync(PRIMARY_SNIPPETS_FILE, 'utf-8');
        this.lastKnownFileContent = raw;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('CodeShelf: Error reading snippets.json:', err);
    }

    // Default seed snippets if brand new and file does not exist
    try {
      ensureDirExists(CODESHELF_DIR);
      const data = JSON.stringify(SEED_SNIPPETS, null, 2);
      this.lastKnownFileContent = data;
      fs.writeFileSync(PRIMARY_SNIPPETS_FILE, data, 'utf-8');
      return SEED_SNIPPETS;
    } catch (err) {
      console.error('CodeShelf: Error creating seed snippets:', err);
    }

    return [];
  };

  public saveSnippets = async (snippets: Snippet[], options?: { skipMerge?: boolean }): Promise<void> => {
    try {
      ensureDirExists(CODESHELF_DIR);
      // Direct write if skipMerge is requested (e.g. for deletions), otherwise merge with disk
      const finalSnippets = options?.skipMerge
        ? snippets
        : (() => {
            const diskSnippets = this.getSnippets();
            return diskSnippets.length > 0 ? mergeSnippets(diskSnippets, snippets).merged : snippets;
          })();

      const data = JSON.stringify(finalSnippets, null, 2);
      this.lastKnownFileContent = data;

      // Atomic write via temporary sibling file with durability barrier and retry loop
      const tempPath = path.join(CODESHELF_DIR, `.snippets.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`);
      fs.writeFileSync(tempPath, data, 'utf-8');

      // Durability barrier
      try {
        const fd = fs.openSync(tempPath, 'r+');
        try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      } catch (fsyncErr) {
        console.warn('CodeShelf: fsync durability barrier failed:', fsyncErr);
      }

      // Retry swap on Windows lock contention
      const backoff = [10, 25, 50];
      let swapped = false;
      for (let attempt = 0; attempt <= 3; attempt++) {
        try {
          fs.renameSync(tempPath, PRIMARY_SNIPPETS_FILE);
          swapped = true;
          break;
        } catch (err: any) {
          const isWinLock = process.platform === 'win32' && (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES');
          if (isWinLock && attempt < 3) {
            try {
              if (fs.existsSync(PRIMARY_SNIPPETS_FILE)) fs.unlinkSync(PRIMARY_SNIPPETS_FILE);
            } catch (unlinkErr) {
              console.warn('CodeShelf: Failed to remove locked snippets file before retry:', unlinkErr);
            }
            const start = Date.now();
            const delay = backoff[attempt] ?? 50;
            while (Date.now() - start < delay) {}
            continue;
          }
          break;
        }
      }

      if (!swapped) {
        fs.writeFileSync(PRIMARY_SNIPPETS_FILE, data, 'utf-8');
        if (fs.existsSync(tempPath)) {
          try {
            fs.unlinkSync(tempPath);
          } catch (unlinkErr) {
            console.warn('CodeShelf: Failed to clean up temp snippets file:', tempPath, unlinkErr);
          }
        }
      }
    } catch (err) {
      console.error('CodeShelf: Error writing snippets.json file:', err);
    }
  };

  public getConfig = (): CodeShelfConfig => {
    try {
      if (fs.existsSync(CONFIG_FILE)) {
        const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
        this.lastKnownConfigContent = raw;
        return validateConfig(JSON.parse(raw));
      }
    } catch (err) {
      console.error('CodeShelf: Error reading config file:', err);
    }

    // If config doesn't exist, create default config file
    try {
      ensureDirExists(CODESHELF_DIR);
      const defaultStr = JSON.stringify(DEFAULT_CODESHELF_CONFIG, null, 2);
      this.lastKnownConfigContent = defaultStr;
      fs.writeFileSync(CONFIG_FILE, defaultStr, 'utf-8');
    } catch (err) {
      console.error('CodeShelf: Error initializing config file:', err);
    }

    return { ...DEFAULT_CODESHELF_CONFIG };
  };

  public saveConfig = async (incoming: Partial<CodeShelfConfig>): Promise<CodeShelfConfig> => {
    try {
      ensureDirExists(CODESHELF_DIR);
      const current = this.getConfig();
      const merged = mergeConfig(current, incoming);
      const data = JSON.stringify(merged, null, 2);
      this.lastKnownConfigContent = data;
      fs.writeFileSync(CONFIG_FILE, data, 'utf-8');
      return merged;
    } catch (err) {
      console.error('CodeShelf: Error saving config file:', err);
      const current = this.getConfig();
      return mergeConfig(current, incoming);
    }
  };

  public getLastKnownContent(): string {
    return this.lastKnownFileContent;
  }

  public setLastKnownContent(content: string) {
    this.lastKnownFileContent = content;
  }

  public getLastKnownConfigContent(): string {
    return this.lastKnownConfigContent;
  }

  public setLastKnownConfigContent(content: string) {
    this.lastKnownConfigContent = content;
  }
}
