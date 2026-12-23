import type { CodeShelfConfig } from "@codeshelf/shared";
import {
  CODESHELF_SYNC_CHANNEL,
  CODESHELF_CONFIG_KEY,
  DEFAULT_CODESHELF_CONFIG,
  validateConfig,
  mergeConfig,
} from "@codeshelf/shared";
import {
  isFileSystemAccessSupported,
  readConfigFromFS,
  writeConfigToFS,
} from "./fileSystemStorage";
import { subscribeToBroadcastMessage, subscribeToHmrEvent } from "./storageEvents";

let _configCache: CodeShelfConfig | null = null;

export let syncChannel: BroadcastChannel | null = null;
if (typeof window !== "undefined" && "BroadcastChannel" in window) {
  try {
    syncChannel = new BroadcastChannel(CODESHELF_SYNC_CHANNEL);
  } catch (err) {
    console.warn("[CodeShelf Storage] BroadcastChannel not supported:", err);
  }
}

// ─── Safe LocalStorage helpers (STRICT PRIVACY GUARANTEE) ────────────────────
// NOTE: User's Gemini API key is NEVER stored in localStorage.
// It is stored exclusively in .codeshelf/config.json (on filesystem) and runtime memory.

function sanitizeAndSaveConfigToLocalStorage(config: CodeShelfConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const safeConfig = { ...config };
    delete safeConfig.geminiApiKey; // STRICT: never store API key in localStorage
    localStorage.setItem(CODESHELF_CONFIG_KEY, JSON.stringify(safeConfig));
  } catch (err) {
    console.warn('[CodeShelf Storage] Failed to cache config in localStorage:', err);
  }
}

// Background eagerly hydrate _configCache if in browser environment
if (typeof window !== 'undefined' && !window.codeshelfApi && typeof fetch !== 'undefined') {
  fetch('/api/storage/config')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && typeof data === 'object') {
        const validated = validateConfig(data);
        _configCache = validated;
        sanitizeAndSaveConfigToLocalStorage(validated);
      }
    })
    .catch(() => {});
}

function purgeApiKeyFromLocalStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = localStorage.getItem(CODESHELF_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.geminiApiKey) {
        delete parsed.geminiApiKey;
        localStorage.setItem(CODESHELF_CONFIG_KEY, JSON.stringify(parsed));
      }
    }
  } catch (err) {
    console.warn('[CodeShelf Storage] Failed to purge legacy API key from localStorage:', err);
  }
}

purgeApiKeyFromLocalStorage();


// ─── Config & Permissions ─────────────────────────────────────────────────────

/**
 * Returns the current configuration synchronously.
 * .codeshelf/config.json is the single source of truth for app configuration and permissions.
 */
export function getLocalConfig(): CodeShelfConfig {
  // 1. Electron Desktop (synchronous IPC)
  if (typeof window !== 'undefined' && window.codeshelfApi) {
    try {
      const config = window.codeshelfApi.getConfig();
      if (config) {
        const validated = validateConfig(config);
        _configCache = validated;
        return validated;
      }
    } catch (err) {
      console.error('[CodeShelf Storage] Failed to load config via codeshelfApi:', err);
    }
  }

  // 2. Return in-memory cache if already hydrated
  if (_configCache !== null) {
    return _configCache;
  }

  // 3. Fallback to localStorage for non-sensitive settings (theme, fontSize, etc.)
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(CODESHELF_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const validated = validateConfig(parsed);
        _configCache = validated;
        return validated;
      }
    } catch (err) {
      console.warn('[CodeShelf Storage] Failed to read config from localStorage:', err);
    }
  }

  return { ...DEFAULT_CODESHELF_CONFIG };
}

/**
 * Loads and ensures the latest configuration is hydrated into _configCache
 * by checking Electron API, the server endpoint /api/storage/config, or the File System Access API.
 * Guarantees that if ~/.codeshelf/config.json contains a geminiApiKey, it is loaded into memory.
 */
export async function ensureConfigLoaded(): Promise<CodeShelfConfig> {
  // 1. Electron Desktop
  if (typeof window !== 'undefined' && window.codeshelfApi) {
    try {
      const config = window.codeshelfApi.getConfig();
      if (config) {
        const validated = validateConfig(config);
        _configCache = validated;
        return validated;
      }
    } catch (err) {
      console.error('[CodeShelf Storage] Failed to load config via codeshelfApi in ensureConfigLoaded:', err);
    }
  }

  // If already in cache with geminiApiKey, return immediately
  if (_configCache && _configCache.geminiApiKey?.trim()) {
    return _configCache;
  }

  // 2. Try fetching from server endpoint (/api/storage/config)
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch('/api/storage/config');
      if (res.ok) {
        const serverConfig = await res.json();
        if (serverConfig && typeof serverConfig === 'object') {
          const validated = validateConfig(serverConfig);
          _configCache = validated;
          sanitizeAndSaveConfigToLocalStorage(validated);
          return validated;
        }
      }
    } catch {}
  }

  // 3. Try reading from File System Access API
  if (isFileSystemAccessSupported()) {
    try {
      const fsConfig = await readConfigFromFS();
      if (fsConfig) {
        const validated = validateConfig(fsConfig);
        _configCache = validated;
        sanitizeAndSaveConfigToLocalStorage(validated);
        return validated;
      }
    } catch {}
  }

  return getLocalConfig();
}

/**
 * Returns the Gemini API key from memory cache or refreshes from storage/server if not yet loaded.
 * Ensures the user is NEVER prompted if their ~/.codeshelf/config.json contains the key.
 */
export async function getOrFetchGeminiApiKey(): Promise<string | undefined> {
  const current = getLocalConfig();
  if (current.geminiApiKey?.trim()) {
    return current.geminiApiKey.trim();
  }
  const refreshed = await ensureConfigLoaded();
  return refreshed.geminiApiKey?.trim();
}

/**
 * Reads config from .codeshelf/config.json via FS API and updates in-memory cache.
 */
export async function refreshConfigFromFS(
  onRefreshed?: (config: CodeShelfConfig) => void
): Promise<CodeShelfConfig | null> {
  if (typeof window !== 'undefined' && window.codeshelfApi) return null;
  if (!isFileSystemAccessSupported()) return null;

  try {
    const fsConfig = await readConfigFromFS();
    if (!fsConfig) return null;
    const validated = validateConfig(fsConfig);
    _configCache = validated;
    sanitizeAndSaveConfigToLocalStorage(validated);
    onRefreshed?.(validated);
    return validated;
  } catch (err) {
    console.error('[CodeShelf Storage] Failed to refresh config from FS:', err);
    return null;
  }
}

/**
 * Persists config to .codeshelf/config.json and updates in-memory cache.
 * .codeshelf/config.json is the single source of truth for configuration & permissions.
 *
 * NOTE: User's Gemini API key is NEVER written to localStorage.
 */
export function saveLocalConfig(
  incoming: Partial<CodeShelfConfig>,
  options?: { replaceCustomArrays?: boolean }
): CodeShelfConfig {
  const current = getLocalConfig();
  const merged = mergeConfig(current, incoming, options);

  // Update in-memory cache
  _configCache = merged;

  // Save non-sensitive settings to localStorage (strips geminiApiKey)
  sanitizeAndSaveConfigToLocalStorage(merged);

  // Multi-tab broadcast (strip geminiApiKey so secrets aren't broadcast across tabs)
  if (syncChannel) {
    try {
      const safeBroadcastConfig = { ...merged };
      delete safeBroadcastConfig.geminiApiKey;
      syncChannel.postMessage({ type: 'sync-config', config: safeBroadcastConfig });
    } catch (err) {
      console.warn('[CodeShelf Storage] Failed to broadcast config update:', err);
    }
  }

  // 1. Electron Desktop (synchronous IPC write to ~/.codeshelf/config.json)
  if (typeof window !== 'undefined' && window.codeshelfApi) {
    try {
      window.codeshelfApi.saveConfig(merged);
      return merged;
    } catch (err) {
      console.error('[CodeShelf Storage] Failed to save config via codeshelfApi:', err);
    }
  }

  // 2. File System Access API → .codeshelf/config.json (async)
  if (isFileSystemAccessSupported()) {
    writeConfigToFS(merged).catch((err) => {
      console.error('[CodeShelf Storage] Failed to write config.json via FS API:', err);
    });
  }

  // 3. Server storage endpoint → .codeshelf/config.json
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    fetch('/api/storage/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(merged),
    }).catch((err) => {
      console.warn('[CodeShelf Storage] Failed to sync config to /api/storage/config:', err);
    });
  }

  return merged;
}

/**
 * Subscribes to live config updates across Vite HMR, Electron IPC, and BroadcastChannel.
 */
export function subscribeToConfigChanges(callback: (config: CodeShelfConfig) => void): () => void {
  const disposers: Array<() => void> = [];

  const updateConfig = (newConfig: CodeShelfConfig) => {
    const validated = validateConfig(newConfig);
    _configCache = validated;
    sanitizeAndSaveConfigToLocalStorage(validated);
    callback(validated);
  };

  // 1. Electron IPC config watcher
  if (typeof window !== 'undefined' && window.codeshelfApi?.onConfigChanged) {
    const unsub = window.codeshelfApi.onConfigChanged((cfg) => {
      updateConfig(cfg);
    });
    disposers.push(unsub);
  }

  // 2. Vite Dev Server HMR config watcher
  disposers.push(
    subscribeToHmrEvent('codeshelf:config-changed', (data) => {
      if (data && typeof data === 'object') {
        updateConfig(data as CodeShelfConfig);
      }
    })
  );

  // 3. BroadcastChannel config broadcast
  disposers.push(
    subscribeToBroadcastMessage(syncChannel, (data) => {
      const msg = data as { type?: string; config?: CodeShelfConfig } | null;
      if (msg?.type === 'sync-config' && msg.config) {
        updateConfig(msg.config);
      }
    })
  );

  // 4. Initial server fetch
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined' && !window.codeshelfApi) {
    fetch('/api/storage/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((serverConfig) => {
        if (serverConfig) {
          updateConfig(serverConfig);
        }
      })
      .catch(() => {});
  }

  // 5. Initial FS API refresh
  if (typeof window !== 'undefined' && !window.codeshelfApi && isFileSystemAccessSupported()) {
    refreshConfigFromFS((fsConfig) => {
      updateConfig(fsConfig);
    }).catch((err) => {
      console.warn('[CodeShelf Storage] Failed to sync config to /api/storage/config:', err);
    });
  }

  return () => {
    disposers.forEach((dispose) => {
      try { dispose(); } catch {}
    });
  };
}
