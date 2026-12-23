import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  type Snippet,
  type CodeShelfConfig,
  DEFAULT_CODESHELF_CONFIG,
  validateConfig,
  mergeConfig,
} from '@codeshelf/shared';
import { STORAGE_DIR, PRIMARY_STORAGE_FILE, CONFIG_FILE } from '../constants';

let lastKnownSnippetsContent = '';
let lastKnownConfigContent = '';

export function getLastKnownSnippetsContent(): string {
  return lastKnownSnippetsContent;
}

export function setLastKnownSnippetsContent(content: string): void {
  lastKnownSnippetsContent = content;
}

export function getLastKnownConfigContent(): string {
  return lastKnownConfigContent;
}

export function setLastKnownConfigContent(content: string): void {
  lastKnownConfigContent = content;
}

export function ensureStorageDir(): void {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
}

export function readConfigFile(): CodeShelfConfig {
  ensureStorageDir();
  if (!fs.existsSync(CONFIG_FILE)) {
    try {
      const defaultStr = JSON.stringify(DEFAULT_CODESHELF_CONFIG, null, 2);
      fs.writeFileSync(CONFIG_FILE, defaultStr, 'utf-8');
      lastKnownConfigContent = defaultStr;
    } catch (err) {
      console.error('Failed to create default config file:', err);
    }
    return { ...DEFAULT_CODESHELF_CONFIG };
  }
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
    lastKnownConfigContent = raw;
    const parsed = JSON.parse(raw);
    return validateConfig(parsed);
  } catch (err) {
    console.error('Failed to read config file:', err);
    return { ...DEFAULT_CODESHELF_CONFIG };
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
      try {
        fs.closeSync(fd);
      } catch (closeErr) {
        console.warn('[CodeShelf Desktop] Failed to close lockfile descriptor:', closeErr);
      }
    }
    try {
      // Verify ownership token before removing the lock so a new owner's lock is never deleted.
      if (fs.existsSync(lockPath) && fs.readFileSync(lockPath, 'utf-8').trim() === token) {
        fs.unlinkSync(lockPath);
      }
    } catch (unlinkErr) {
      console.warn('[CodeShelf Desktop] Failed to remove lockfile:', lockPath, unlinkErr);
    }
  }
}

function atomicWriteFileSyncUnlocked(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  const tempPath = path.join(
    dir,
    `.${path.basename(filePath)}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
  );

  // 1. Write content to temporary sibling file
  fs.writeFileSync(tempPath, content, 'utf-8');

  // 2. Durability barrier: flush file buffers to physical media
  try {
    const fd = fs.openSync(tempPath, 'r+');
    try {
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
  } catch (fsyncErr) {
    console.warn('[CodeShelf Desktop] fsyncSync warning for temp file:', tempPath, fsyncErr);
  }

  // 3. Atomic directory swap. Never unlink the sole valid destination file
  //    or fall back to an unsafe direct overwrite — preserve the previous valid copy.
  try {
    fs.renameSync(tempPath, filePath);
  } catch (renameErr) {
    if (fs.existsSync(tempPath)) {
      try {
        fs.unlinkSync(tempPath);
      } catch (unlinkErr) {
        console.warn('[CodeShelf Desktop] Failed to clean up temp file:', tempPath, unlinkErr);
      }
    }
    throw renameErr;
  }
}

function atomicWriteFileSync(filePath: string, content: string): void {
  withFileLock(filePath, () => atomicWriteFileSyncUnlocked(filePath, content));
}

function backupCorruptFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      const backupPath = `${filePath}.corrupt.${Date.now()}.bak`;
      fs.copyFileSync(filePath, backupPath);
      console.warn('[CodeShelf Desktop] Backed up corrupt storage file to:', backupPath);
    }
  } catch (err) {
    console.warn('[CodeShelf Desktop] Failed to back up corrupt storage file:', filePath, err);
  }
}

export function writeConfigFile(incomingConfig: Partial<CodeShelfConfig>): boolean {
  ensureStorageDir();
  try {
    return withFileLock(CONFIG_FILE, () => {
      const current = readConfigFile();
      const merged = mergeConfig(current, incomingConfig);
      const data = JSON.stringify(merged, null, 2);
      atomicWriteFileSyncUnlocked(CONFIG_FILE, data);
      lastKnownConfigContent = data;
      if (process.platform !== 'win32') {
        try {
          fs.chmodSync(CONFIG_FILE, 0o600);
        } catch (chmodErr) {
          console.warn('[CodeShelf Desktop] Failed to restrict config.json permissions to 0600:', chmodErr);
        }
      }
      return true;
    });
  } catch (err) {
    console.error('Failed to write config file:', err);
    return false;
  }
}

export function readSnippetsFromFile(): Snippet[] | null {
  ensureStorageDir();

  if (fs.existsSync(PRIMARY_STORAGE_FILE)) {
    try {
      const data = fs.readFileSync(PRIMARY_STORAGE_FILE, 'utf-8');
      lastKnownSnippetsContent = data;
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
      backupCorruptFile(PRIMARY_STORAGE_FILE);
    } catch (err) {
      console.error('Failed to read snippets.json:', err);
      backupCorruptFile(PRIMARY_STORAGE_FILE);
    }
  }

  return null;
}

/**
 * Writes snippets directly to snippets.json using atomic writes.
 * Updates lastKnownSnippetsContent ONLY after atomic persistence succeeds.
 */
export function writeSnippetsToFile(snippets: Snippet[]): boolean {
  ensureStorageDir();
  try {
    const data = JSON.stringify(snippets, null, 2);
    atomicWriteFileSync(PRIMARY_STORAGE_FILE, data);
    lastKnownSnippetsContent = data;
    return true;
  } catch (err) {
    console.error('Failed to write snippets file:', err);
    return false;
  }
}

/**
 * Reads sibling tombstones.json persisted by cooperating clients (e.g., VS Code).
 * Returns [] when absent; logs a warning and preserves the file if malformed.
 */
export function readTombstonesFile(): Snippet[] {
  const tombstonesPath = path.join(STORAGE_DIR, 'tombstones.json');
  if (!fs.existsSync(tombstonesPath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(tombstonesPath, 'utf-8'));
    return Array.isArray(parsed) ? (parsed as Snippet[]) : [];
  } catch (err) {
    console.warn('[CodeShelf Desktop] Failed to read tombstones.json (preserving file):', err);
    return [];
  }
}
