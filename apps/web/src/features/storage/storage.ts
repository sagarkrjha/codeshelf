import type {
  Snippet,
  CreateSnippetInput,
  UpdateSnippetInput,
  SnippetRevision,
} from "@codeshelf/shared";
import {
  SEED_SNIPPETS,
  CODESHELF_STORAGE_KEY,
  normalizeSnippetVersion,
  hasSnippetMarkdownChanged,
  serializeSnippetToMarkdown,
  parseMarkdownToSnippet,
  computeSnippetHash,
  mergeSnippets,
} from "@codeshelf/shared";
import {
  isFileSystemAccessSupported,
  readSnippetsFromFS,
  writeSnippetsToFS,
} from "./fileSystemStorage";
import { syncChannel } from "./configStorage";
import { subscribeToBroadcastMessage, subscribeToHmrEvent } from "./storageEvents";

export {
  getLocalConfig,
  ensureConfigLoaded,
  getOrFetchGeminiApiKey,
  refreshConfigFromFS,
  saveLocalConfig,
  subscribeToConfigChanges,
} from "./configStorage";

// ─── In-memory cache ──────────────────────────────────────────────────────────
// Fast synchronous access layer, kept in sync with .codeshelf/config.json
// and snippets.json.

let _snippetsCache: Snippet[] | null = null;

// ─── Snippets ─────────────────────────────────────────────────────────────────

/**
 * Returns the current in-memory snippet cache synchronously.
 * Survives reloads and offline state via localStorage cache,
 * then background synchronizes with snippets.json.
 */
function isValidSnippetRecord(value: unknown): value is Snippet {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Snippet>;
  return typeof s.id === 'string' && s.id.trim().length > 0 && typeof s.title === 'string' && s.title.trim().length > 0;
}

export function getLocalSnippets(): Snippet[] {
  // 1. Electron Desktop (synchronous IPC)
  if (typeof window !== 'undefined' && window.codeshelfApi) {
    try {
      const fileSnippets = window.codeshelfApi.getSnippets();
      if (Array.isArray(fileSnippets)) {
        const normalized = fileSnippets.filter(isValidSnippetRecord).map(normalizeSnippetVersion);
        _snippetsCache = normalized;
        return normalized;
      }
    } catch (err) {
      console.error('[CodeShelf Storage] Failed to load snippets via codeshelfApi:', err);
    }
  }

  // 2. Return in-memory cache if already hydrated
  if (_snippetsCache !== null) {
    return _snippetsCache;
  }

  // 3. Check localStorage cache (preserve empty arrays so deleting the last snippet persists)
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(CODESHELF_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const normalized = parsed.filter(isValidSnippetRecord).map(normalizeSnippetVersion);
          _snippetsCache = normalized;
          return normalized;
        }
      }
    } catch (err) {
      console.warn('[CodeShelf Storage] Failed to read snippets from localStorage:', err);
    }
  }

  // 4. Default seeds as baseline before async storage loads real file data
  const seeds = SEED_SNIPPETS.map(normalizeSnippetVersion);
  _snippetsCache = seeds;
  return seeds;
}

/**
 * Reads snippets from snippets.json via FS Access API
 * and safely merges with local cache without losing data.
 */
export async function refreshSnippetsFromFS(
  onRefreshed?: (snippets: Snippet[]) => void
): Promise<Snippet[] | null> {
  if (typeof window !== 'undefined' && window.codeshelfApi) return null;
  if (!isFileSystemAccessSupported()) return null;

  try {
    const fsSnippets = await readSnippetsFromFS();
    if (!fsSnippets) return null;

    const current = _snippetsCache || [];
    const { merged } = mergeSnippets(current, fsSnippets);
    const normalized = merged.map(normalizeSnippetVersion);

    _snippetsCache = normalized;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(CODESHELF_STORAGE_KEY, JSON.stringify(normalized));
      } catch (err) {
        console.warn('[CodeShelf Storage] Failed to cache snippets in localStorage:', err);
      }
    }

    onRefreshed?.(normalized);
    return normalized;
  } catch (err) {
    console.error('[CodeShelf Storage] Failed to refresh snippets from FS:', err);
    return null;
  }
}

/**
 * Persists snippets to the file system and updates the in-memory cache.
 *
 * Conflict safety:
 * 1. Electron Desktop  → IPC merges with ~/.codeshelf/snippets.json
 * 2. Web (FS API)      → writeSnippetsToFS merges with disk before writing
 * 3. Web (API server)  → POST /api/storage/snippets merges with disk before writing
 */
export function saveLocalSnippets(snippets: Snippet[]): void {
  const normalized = snippets.map(normalizeSnippetVersion);

  // Update in-memory cache
  _snippetsCache = normalized;

  // Persist to localStorage cache for offline/instant refresh
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(CODESHELF_STORAGE_KEY, JSON.stringify(normalized));
    } catch (err) {
      console.warn('[CodeShelf Storage] Failed to cache snippets in localStorage:', err);
    }
  }

  // Multi-tab broadcast
  if (syncChannel) {
    try {
      syncChannel.postMessage({ type: 'sync', snippets: normalized });
    } catch (err) {
      console.warn('[CodeShelf Storage] Failed to broadcast snippets update:', err);
    }
  }

  // 1. Electron Desktop (synchronous IPC)
  if (typeof window !== 'undefined' && window.codeshelfApi) {
    try {
      window.codeshelfApi.saveSnippets(normalized);
      return;
    } catch (err) {
      console.error('[CodeShelf Storage] Failed to save snippets via codeshelfApi:', err);
    }
  }

  // 2. File System Access API → snippets.json (async, conflict-free merge)
  if (isFileSystemAccessSupported()) {
    writeSnippetsToFS(normalized).catch((err) => {
      console.error('[CodeShelf Storage] Failed to write snippets.json via FS API:', err);
    });
  }

  // 3. Server storage endpoint — keeps ~/.codeshelf/snippets.json in sync bidirectionally
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    fetch('/api/storage/snippets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalized),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.snippets && Array.isArray(data.snippets)) {
          const serverMerged = data.snippets.map(normalizeSnippetVersion);
          _snippetsCache = serverMerged;
        }
      })
      .catch((err) => {
        console.warn('[CodeShelf Storage] Failed to sync snippets to /api/storage/snippets:', err);
      });
  }
}

/**
 * Subscribes to snippet updates from all environments and triggers initial
 * bidirectional sync from snippets.json on startup.
 */
export function subscribeToSnippetChanges(callback: (snippets: Snippet[]) => void): () => void {
  const disposers: Array<() => void> = [];

  // Helper to safely update in-memory cache and notify subscriber
  const updateAndNotify = (incoming: Snippet[]) => {
    const normalized = incoming.map(normalizeSnippetVersion);
    _snippetsCache = normalized;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(CODESHELF_STORAGE_KEY, JSON.stringify(normalized));
      } catch (err) {
        console.warn('[CodeShelf Storage] Failed to cache snippets in localStorage:', err);
      }
    }
    callback(normalized);
  };

  // 1. Electron IPC file watcher
  if (typeof window !== 'undefined' && window.codeshelfApi?.onSnippetsChanged) {
    const unsub = window.codeshelfApi.onSnippetsChanged((updated) => {
      updateAndNotify(updated);
    });
    disposers.push(unsub);
  }

  // 2. Vite Dev Server HMR (Disk change → Web browser bridge)
  disposers.push(
    subscribeToHmrEvent('codeshelf:snippets-changed', (data) => {
      if (Array.isArray(data)) {
        updateAndNotify(data as Snippet[]);
      }
    })
  );

  // 3. Multi-tab BroadcastChannel
  disposers.push(
    subscribeToBroadcastMessage(syncChannel, (data) => {
      const msg = data as { type?: string; snippets?: unknown } | null;
      if (msg?.type === 'sync' && Array.isArray(msg.snippets)) {
        updateAndNotify(msg.snippets as Snippet[]);
      }
    })
  );

  if (typeof window !== 'undefined') {
    // 4. Server API fetch on startup (loads ~/.codeshelf/snippets.json immediately)
    if (typeof fetch !== 'undefined' && !window.codeshelfApi) {
      fetch('/api/storage/snippets')
        .then((res) => (res.ok ? res.json() : null))
        .then((serverSnippets) => {
          if (Array.isArray(serverSnippets) && serverSnippets.length > 0) {
            updateAndNotify(serverSnippets);
          }
        })
        .catch(() => {});
    }

    // 5. File System Access API initial async load
    if (!window.codeshelfApi && isFileSystemAccessSupported()) {
      refreshSnippetsFromFS((fsSnippets) => {
        updateAndNotify(fsSnippets);
      }).catch((err) => {
      console.warn('[CodeShelf Storage] Failed to sync config to /api/storage/config:', err);
    });
    }

    // 6. Tab focus auto-sync (picks up external edits made in VS Code or Terminal)
    const onFocus = () => {
      if (typeof fetch !== 'undefined' && !window.codeshelfApi) {
        fetch('/api/storage/snippets')
          .then((res) => (res.ok ? res.json() : null))
          .then((serverSnippets) => {
            if (Array.isArray(serverSnippets) && serverSnippets.length > 0) {
              updateAndNotify(serverSnippets);
            }
          })
          .catch(() => {});
      }
      if (!window.codeshelfApi && isFileSystemAccessSupported()) {
        refreshSnippetsFromFS((fsSnippets) => {
          updateAndNotify(fsSnippets);
        }).catch((err) => {
      console.warn('[CodeShelf Storage] Failed to sync config to /api/storage/config:', err);
    });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') onFocus();
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    disposers.push(() => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    });
  }

  return () => {
    disposers.forEach((dispose) => {
      try { dispose(); } catch {}
    });
  };
}

// ─── Snippet CRUD ─────────────────────────────────────────────────────────────

export function addSnippet(input: CreateSnippetInput): Snippet {
  const snippets = getLocalSnippets();
  const now = new Date().toISOString();
  const newSnippet: Snippet = normalizeSnippetVersion({
    ...input,
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `snip-${crypto.randomUUID()}`
        : `snip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tags: input.tags || [],
    technology: input.technology || [],
    usage: input.usage || [],
    version: 1,
    createdAt: now,
    updatedAt: now,
    history: [],
    hash: computeSnippetHash(input),
  });

  const updated = [newSnippet, ...snippets];
  saveLocalSnippets(updated);
  return newSnippet;
}

export function updateSnippet(id: string, input: UpdateSnippetInput): Snippet | null {
  const snippets = getLocalSnippets();
  const index = snippets.findIndex((s) => s.id === id);
  if (index === -1) return null;

  const current = normalizeSnippetVersion(snippets[index]!);
  const currentVersion = current.version || 1;

  // Snapshot current state into history if any Markdown-visible field changed
  const history = [...(current.history || [])];
  const hasMarkdownChanged = hasSnippetMarkdownChanged(current, input);

  if (hasMarkdownChanged) {
    const revision: SnippetRevision = {
      version: currentVersion,
      code: current.code,
      description: current.description,
      markdown: serializeSnippetToMarkdown(current),
      changeSummary: input.changeSummary || `Version ${currentVersion} snapshot`,
      timestamp: current.updatedAt,
      hash: current.hash || computeSnippetHash(current),
      snapshot: {
        title: current.title,
        description: current.description,
        code: current.code,
        language: current.language,
        category: current.category,
        subcategory: current.subcategory,
        tags: [...current.tags],
        technology: current.technology ? [...current.technology] : undefined,
        usage: current.usage ? [...current.usage] : undefined,
        complexity: current.complexity ? { ...current.complexity } : undefined,
      },
    };
    history.unshift(revision);
  }

  const updatedSnippet: Snippet = normalizeSnippetVersion({
    ...current,
    ...input,
    id: current.id,
    version: hasMarkdownChanged ? history.length + 1 : currentVersion,
    history,
    hash: computeSnippetHash({ ...current, ...input }),
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
  });

  snippets[index] = updatedSnippet;
  saveLocalSnippets(snippets);
  return updatedSnippet;
}

export function revertToRevision(id: string, targetVersion: number): Snippet | null {
  const snippets = getLocalSnippets();
  const target = snippets.find((s) => s.id === id);
  if (!target || !target.history) return null;

  const normalized = normalizeSnippetVersion(target);
  const revision = normalized.history?.find((h: SnippetRevision) => h.version === targetVersion);
  if (!revision) return null;

  let restoredProps: Partial<Snippet> = {};
  if (revision.snapshot) {
    restoredProps = { ...revision.snapshot };
  } else if (revision.markdown) {
    restoredProps = { ...parseMarkdownToSnippet(revision.markdown) };
  } else {
    restoredProps = { code: revision.code, description: revision.description };
  }

  return updateSnippet(id, {
    ...restoredProps,
    changeSummary: `Reverted to v${targetVersion}`,
  });
}

export function deleteSnippet(id: string): boolean {
  const snippets = getLocalSnippets();
  const filtered = snippets.filter((s) => s.id !== id);
  if (filtered.length === snippets.length) return false;
  saveLocalSnippets(filtered);
  return true;
}

export function getSnippetById(id: string): Snippet | undefined {
  return getLocalSnippets().find((s) => s.id === id);
}
