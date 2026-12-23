import type { Snippet, SnippetRevision } from '../../models/models';
import { computeSha256Sync } from '../crypto/sha256';
import { normalizeSnippetVersion } from '../versioning/versioning';

export const CODESHELF_DIR_NAME = '.codeshelf';
export const CODESHELF_PRIMARY_SNIPPET_FILENAME = 'snippets.json';
export const CODESHELF_SNIPPETS_FILENAME = 'snippets.json';
export const CODESHELF_SNIPPET_FILENAMES = ['snippets.json'] as const;
export const CODESHELF_STORAGE_KEY = 'codeshelf_snippets_v1';
export const CODESHELF_CONFIG_KEY = 'codeshelf_config_v1';
export const CODESHELF_SYNC_CHANNEL = 'codeshelf_sync_channel';

export interface SnippetConflict {
  id: string;
  reason: 'equal_timestamp_divergence';
  existingUpdatedAt: string;
  incomingUpdatedAt: string;
  existingHash: string;
  incomingHash: string;
}

export type SnippetWithTombstone = Snippet & { deletedAt?: string };

export interface SnippetMergeResult {
  merged: Snippet[];
  added: number;
  updated: number;
  unchanged: number;
  conflicts: SnippetConflict[];
  tombstones: string[];
}

function hashSnippetContent(snippet: Snippet): string {
  const payload = JSON.stringify({
    title: snippet.title,
    language: snippet.language,
    code: snippet.code,
    description: snippet.description ?? '',
    category: snippet.category ?? '',
    subcategory: snippet.subcategory ?? '',
    tags: snippet.tags ?? [],
  });
  return computeSha256Sync(payload);
}

function revisionIdentityKey(rev: SnippetRevision): string {
  const payload = JSON.stringify({
    version: rev.version,
    timestamp: rev.timestamp,
    changeSummary: rev.changeSummary ?? '',
    code: rev.code ?? '',
    markdown: rev.markdown ?? '',
    description: rev.description ?? '',
  });
  return computeSha256Sync(payload);
}

function mergeRevisions(
  primary: SnippetRevision[] | undefined,
  secondary: SnippetRevision[] | undefined
): SnippetRevision[] {
  const seen = new Set<string>();
  const combined: SnippetRevision[] = [];
  for (const rev of [...(primary || []), ...(secondary || [])]) {
    const key = revisionIdentityKey(rev);
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(rev);
    }
  }
  return combined;
}

/**
 * Synchronizes two snippet collections (e.g. from local storage, file disk, or another device).
 * - Resolves non-equal timestamps by selecting the newer record while preserving revisions from both sides.
 * - Deduplicates revisions by (version, timestamp, contentHash) to prevent version-number collisions.
 * - On equal timestamps with divergent content, preserves both versions in history and emits a conflict entry.
 */
export function mergeSnippets(
  baseSnippets: SnippetWithTombstone[],
  incomingSnippets: SnippetWithTombstone[]
): SnippetMergeResult {
  const map = new Map<string, SnippetWithTombstone>();
  const tombstones = new Map<string, number>();

  const recordTombstone = (s: SnippetWithTombstone): boolean => {
    if (!s.deletedAt) return false;
    const deletedMs = new Date(s.deletedAt).getTime();
    if (!Number.isFinite(deletedMs)) return false;
    const prev = tombstones.get(s.id);
    if (prev === undefined || deletedMs > prev) {
      tombstones.set(s.id, deletedMs);
    }
    return true;
  };

  baseSnippets.forEach((s) => {
    if (!s.id) return;
    if (recordTombstone(s)) {
      map.delete(s.id);
      return;
    }
    map.set(s.id, s);
  });

  let added = 0;
  let updated = 0;
  let unchanged = 0;
  const conflicts: SnippetConflict[] = [];

  for (const incoming of incomingSnippets) {
    if (!incoming.id) continue;
    if (recordTombstone(incoming)) {
      const deletedMs = tombstones.get(incoming.id)!;
      const existing = map.get(incoming.id);
      if (existing && new Date(existing.updatedAt).getTime() <= deletedMs) {
        map.delete(incoming.id);
        updated++;
      }
      continue;
    }
    if (!incoming.title) continue;

    const tombstoneMs = tombstones.get(incoming.id);
    if (tombstoneMs !== undefined) {
      const incomingUpdatedMs = new Date(incoming.updatedAt).getTime();
      if (incomingUpdatedMs <= tombstoneMs) {
        unchanged++;
        continue;
      }
      tombstones.delete(incoming.id);
    }

    if (!map.has(incoming.id)) {
      map.set(incoming.id, incoming);
      added++;
    } else {
      const existing = map.get(incoming.id)!;
      const existingUpdated = new Date(existing.updatedAt).getTime();
      const incomingUpdated = new Date(incoming.updatedAt).getTime();

      if (incomingUpdated > existingUpdated) {
        const combinedHistory = mergeRevisions(incoming.history, existing.history);
        map.set(incoming.id, normalizeSnippetVersion({
          ...incoming,
          history: combinedHistory,
        }));
        updated++;
      } else if (existingUpdated > incomingUpdated) {
        const combinedHistory = mergeRevisions(existing.history, incoming.history);
        map.set(incoming.id, normalizeSnippetVersion({
          ...existing,
          history: combinedHistory,
        }));
        unchanged++;
      } else {
        const existingHash = hashSnippetContent(existing);
        const incomingHash = hashSnippetContent(incoming);
        const combinedHistory = mergeRevisions(existing.history, incoming.history);

        if (existingHash !== incomingHash) {
          const existingVer = existing.version ?? 1;
          const incomingVer = incoming.version ?? 1;
          if (incomingVer !== existingVer) {
            // Logical version tie-breaker when timestamps collide
            const winner = incomingVer > existingVer ? incoming : existing;
            const loser = incomingVer > existingVer ? existing : incoming;
            const loserRev: SnippetRevision = {
              version: loser.version ?? 1,
              code: loser.code,
              markdown: loser.markdown,
              changeSummary: `Concurrent edit preserved (v${loser.version ?? 1})`,
              timestamp: loser.updatedAt,
            };
            map.set(incoming.id, normalizeSnippetVersion({
              ...winner,
              history: mergeRevisions(combinedHistory, [loserRev]),
            }));
          } else {
            // Preserve incoming snapshot in history so no user data is silently discarded
            const preservedIncomingRev: SnippetRevision = {
              version: incoming.version ?? existing.version ?? 1,
              code: incoming.code,
              markdown: incoming.markdown,
              changeSummary: `Sync conflict snapshot (incoming ${incoming.updatedAt})`,
              timestamp: incoming.updatedAt,
            };
            const withConflictHistory = mergeRevisions(combinedHistory, [preservedIncomingRev]);
            map.set(incoming.id, normalizeSnippetVersion({
              ...existing,
              history: withConflictHistory,
            }));
          }
          conflicts.push({
            id: existing.id,
            reason: 'equal_timestamp_divergence',
            existingUpdatedAt: existing.updatedAt,
            incomingUpdatedAt: incoming.updatedAt,
            existingHash,
            incomingHash,
          });
        } else {
          map.set(incoming.id, normalizeSnippetVersion({
            ...existing,
            history: combinedHistory,
          }));
        }
        unchanged++;
      }
    }
  }

  // Preserve descending order by updatedAt and normalize versions
  const merged = Array.from(map.values())
    .map(normalizeSnippetVersion)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return {
    merged,
    added,
    updated,
    unchanged,
    conflicts,
    tombstones: Array.from(tombstones.keys()).sort(),
  };
}

/**
 * Creates a deletion tombstone preserving snippet identity and timestamp
 * so deletions propagate cleanly across clients without resurrection.
 */
export function createDeletionTombstone(
  snippet: Snippet,
  deletedAt: string = new Date().toISOString()
): SnippetWithTombstone {
  return {
    ...snippet,
    deletedAt,
    updatedAt: deletedAt,
  };
}
