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

export interface SnippetMergeResult {
  merged: Snippet[];
  added: number;
  updated: number;
  unchanged: number;
  conflicts: SnippetConflict[];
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
  baseSnippets: Snippet[],
  incomingSnippets: Snippet[]
): SnippetMergeResult {
  const map = new Map<string, Snippet>();
  baseSnippets.forEach((s) => {
    if (s.id) map.set(s.id, s);
  });

  let added = 0;
  let updated = 0;
  let unchanged = 0;
  const conflicts: SnippetConflict[] = [];

  for (const incoming of incomingSnippets) {
    if (!incoming.id || !incoming.title) continue;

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
  };
}
