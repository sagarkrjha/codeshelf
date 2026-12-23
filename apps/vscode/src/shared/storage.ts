import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import * as crypto from 'node:crypto';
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
  createDeletionTombstone,
  type SnippetWithTombstone,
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

const LOCK_STALE_MS = 10_000;

function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err: unknown) {
    return (err as { code?: string }).code === 'EPERM';
  }
}

function withFileLock<T>(targetPath: string, fn: () => T): T {
  const lockPath = `${targetPath}.lock`;
  const token = `${process.pid}:${crypto.randomUUID()}:${Date.now()}`;
  let fd: number | null = null;
  try {
    fd = fs.openSync(lockPath, 'wx');
    fs.writeFileSync(fd, token, 'utf-8');
  } catch (err: unknown) {
    const code = (err as { code?: string }).code;
    if (code === 'EEXIST') {
      let shouldBreakLock = false;
      try {
        const raw = fs.readFileSync(lockPath, 'utf-8').trim();
        const pid = Number(raw.split(':')[0]);
        if (Number.isInteger(pid) && pid > 0) {
          shouldBreakLock = !isProcessAlive(pid);
        } else {
          const stat = fs.statSync(lockPath);
          shouldBreakLock = Date.now() - stat.mtimeMs > LOCK_STALE_MS;
        }
      } catch {
        shouldBreakLock = false;
      }

      if (shouldBreakLock) {
        fs.unlinkSync(lockPath);
        fd = fs.openSync(lockPath, 'wx');
        fs.writeFileSync(fd, token, 'utf-8');
      } else {
        throw new Error(`Storage file is currently locked by another active process: ${targetPath}`);
      }
    } else {
      throw err;
    }
  }
  try {
    return fn();
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch (e) { console.warn('CodeShelf: Failed to close lock fd:', e); }
    }
    try {
      // Verify ownership token before removing the lock so a new owner's lock is never deleted.
      if (fs.existsSync(lockPath) && fs.readFileSync(lockPath, 'utf-8').trim() === token) {
        fs.unlinkSync(lockPath);
      }
    } catch (e) { console.warn('CodeShelf: Failed to remove lockfile:', lockPath, e); }
  }
}

export class SnippetsStorage {
  private lastKnownFileContent = '';
  private lastKnownConfigContent = '';

  constructor(_context?: vscode.ExtensionContext) {}

  private readExistingSnippetsStrict = (): Snippet[] => {
    const raw = fs.readFileSync(PRIMARY_SNIPPETS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error('snippets.json root value is not an array; preserving corrupt file.');
    }
    this.lastKnownFileContent = raw;
    return parsed;
  };

  public getSnippets = (): Snippet[] => {
    if (fs.existsSync(PRIMARY_SNIPPETS_FILE)) {
      try {
        return this.readExistingSnippetsStrict();
      } catch (err) {
        // NEVER overwrite an existing corrupt snippets.json with SEED_SNIPPETS.
        console.error('CodeShelf: Error reading snippets.json (preserving existing file):', err);
        return [];
      }
    }

    // Only seed when snippets.json does not exist yet
    try {
      ensureDirExists(CODESHELF_DIR);
      const data = JSON.stringify(SEED_SNIPPETS, null, 2);
      fs.writeFileSync(PRIMARY_SNIPPETS_FILE, data, 'utf-8');
      this.lastKnownFileContent = data;
      return SEED_SNIPPETS;
    } catch (err) {
      console.error('CodeShelf: Error creating seed snippets:', err);
    }

    return [];
  };

  public saveSnippets = async (snippets: Snippet[], options?: { skipMerge?: boolean }): Promise<void> => {
    try {
      ensureDirExists(CODESHELF_DIR);
      // Lock the ENTIRE read -> merge -> temp write -> fsync -> rename transaction.
      withFileLock(PRIMARY_SNIPPETS_FILE, () => {
        const finalSnippets = options?.skipMerge
          ? snippets
          : (() => {
              if (!fs.existsSync(PRIMARY_SNIPPETS_FILE)) return snippets;
              const diskSnippets = this.readExistingSnippetsStrict();
              return diskSnippets.length > 0 ? mergeSnippets(diskSnippets, snippets).merged : snippets;
            })();

        const data = JSON.stringify(finalSnippets, null, 2);
        const tempPath = path.join(
          CODESHELF_DIR,
          `.snippets.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
        );
        fs.writeFileSync(tempPath, data, 'utf-8');

        // Durability barrier
        try {
          const fd = fs.openSync(tempPath, 'r+');
          try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
        } catch (fsyncErr) {
          console.warn('CodeShelf: fsync durability barrier failed:', fsyncErr);
        }

        try {
          fs.renameSync(tempPath, PRIMARY_SNIPPETS_FILE);
          this.lastKnownFileContent = data;
        } catch (renameErr) {
          if (fs.existsSync(tempPath)) {
            try {
              fs.unlinkSync(tempPath);
            } catch (unlinkErr) {
              console.warn('CodeShelf: Failed to clean up temp snippets file:', tempPath, unlinkErr);
            }
          }
          throw renameErr;
        }
      });
    } catch (err) {
      console.error('CodeShelf: Error writing snippets.json file:', err);
    }
  };

  /**
   * Transactionally deletes a snippet by ID while holding the exclusive file lock.
   * Prevents concurrent updates from being overwritten by a stale pre-lock snapshot.
   */
  public deleteSnippetById = async (id: string): Promise<boolean> => {
    try {
      ensureDirExists(CODESHELF_DIR);
      return withFileLock(PRIMARY_SNIPPETS_FILE, () => {
        if (!fs.existsSync(PRIMARY_SNIPPETS_FILE)) {
          return false;
        }
        const diskSnippets = this.readExistingSnippetsStrict();
        const target = diskSnippets.find((s) => s.id === id);
        if (!target) {
          return false;
        }
        const remaining = diskSnippets.filter((s) => s.id !== id);

        // Persist deletion tombstone in sibling tombstones.json so deletions propagate cleanly
        try {
          const tombstonesPath = path.join(CODESHELF_DIR, 'tombstones.json');
          let existingTombstones: SnippetWithTombstone[] = [];
          if (fs.existsSync(tombstonesPath)) {
            const parsed = JSON.parse(fs.readFileSync(tombstonesPath, 'utf-8'));
            if (Array.isArray(parsed)) existingTombstones = parsed as SnippetWithTombstone[];
          }
          existingTombstones.push(createDeletionTombstone(target));
          const tTmp = path.join(CODESHELF_DIR, `.tombstones.${Date.now()}.tmp`);
          fs.writeFileSync(tTmp, JSON.stringify(existingTombstones, null, 2), 'utf-8');
          fs.renameSync(tTmp, tombstonesPath);
        } catch (tombErr) {
          console.warn('CodeShelf: Failed to persist deletion tombstone:', tombErr);
        }

        const data = JSON.stringify(remaining, null, 2);
        const tempPath = path.join(
          CODESHELF_DIR,
          `.snippets.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
        );
        fs.writeFileSync(tempPath, data, 'utf-8');

        try {
          const fd = fs.openSync(tempPath, 'r+');
          try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
        } catch (fsyncErr) {
          console.warn('CodeShelf: fsync durability barrier failed:', fsyncErr);
        }

        try {
          fs.renameSync(tempPath, PRIMARY_SNIPPETS_FILE);
          this.lastKnownFileContent = data;
          return true;
        } catch (renameErr) {
          if (fs.existsSync(tempPath)) {
            try {
              fs.unlinkSync(tempPath);
            } catch (unlinkErr) {
              console.warn('CodeShelf: Failed to clean up temp snippets file:', tempPath, unlinkErr);
            }
          }
          throw renameErr;
        }
      });
    } catch (err) {
      console.error('CodeShelf: Error deleting snippet:', id, err);
      return false;
    }
  };

  public getConfig = (): CodeShelfConfig => {
    if (fs.existsSync(CONFIG_FILE)) {
      try {
        const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
        this.lastKnownConfigContent = raw;
        return validateConfig(JSON.parse(raw));
      } catch (err) {
        console.error('CodeShelf: Error reading config file (preserving corrupt file):', err);
        return { ...DEFAULT_CODESHELF_CONFIG };
      }
    }

    // Only create default config when config.json does not exist yet
    try {
      ensureDirExists(CODESHELF_DIR);
      const defaultStr = JSON.stringify(DEFAULT_CODESHELF_CONFIG, null, 2);
      fs.writeFileSync(CONFIG_FILE, defaultStr, 'utf-8');
      this.lastKnownConfigContent = defaultStr;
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
      const tempPath = path.join(CODESHELF_DIR, `.config.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`);
      fs.writeFileSync(tempPath, data, 'utf-8');
      try {
        fs.renameSync(tempPath, CONFIG_FILE);
      } catch (renameErr) {
        if (fs.existsSync(tempPath)) {
          try {
            fs.unlinkSync(tempPath);
          } catch (unlinkErr) {
            console.warn('CodeShelf: Failed to clean up temp config file:', tempPath, unlinkErr);
          }
        }
        throw renameErr;
      }
      this.lastKnownConfigContent = data;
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
