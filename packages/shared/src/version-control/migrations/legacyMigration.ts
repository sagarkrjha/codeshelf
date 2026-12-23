import type { Snippet } from '../../models/models';
import { serializeSnippetToMarkdown } from '../../features/markdown/markdown';
import { computeSha256Sync } from '../../features/crypto/sha256';

export const LEGACY_MIGRATION_SCHEMA_VERSION = 1;

export interface MigratedSnippetArtifact {
  id: string;
  relativePath: string;
  content: string;
  sha256: string;
}

export interface MigrationIssue {
  index: number;
  snippetId?: string;
  reason: string;
}

export interface LegacyMigrationPlan {
  schemaVersion: number;
  dryRun: boolean;
  totalInput: number;
  validCount: number;
  skippedCount: number;
  artifacts: MigratedSnippetArtifact[];
  issues: MigrationIssue[];
  backupManifestHash: string;
}

function sanitizeSnippetFileId(id: string): string {
  const cleaned = id.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    throw new Error(`Unsafe snippet ID for filesystem path: "${id}"`);
  }
  return cleaned;
}

/**
 * Produces a deterministic, idempotent migration plan converting legacy
 * `snippets.json` records into `.codeshelf/snippets/<stable-id>.md` artifacts.
 *
 * Does not mutate any files on disk; callers must verify backups before writing.
 */
export function planLegacySnippetMigration(
  rawInput: unknown,
  options: { dryRun?: boolean } = {}
): LegacyMigrationPlan {
  const dryRun = options.dryRun ?? true;
  const issues: MigrationIssue[] = [];
  const artifacts: MigratedSnippetArtifact[] = [];
  const seenIds = new Set<string>();

  if (!Array.isArray(rawInput)) {
    return {
      schemaVersion: LEGACY_MIGRATION_SCHEMA_VERSION,
      dryRun,
      totalInput: 0,
      validCount: 0,
      skippedCount: 0,
      artifacts: [],
      issues: [{ index: -1, reason: 'Legacy snippets payload is not an array.' }],
      backupManifestHash: computeSha256Sync(''),
    };
  }

  for (let i = 0; i < rawInput.length; i++) {
    const entry = rawInput[i];
    if (!entry || typeof entry !== 'object') {
      issues.push({ index: i, reason: 'Entry is not an object.' });
      continue;
    }

    const record = entry as Partial<Snippet>;
    if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
      issues.push({ index: i, reason: 'Missing or invalid snippet id.' });
      continue;
    }

    const id = record.id.trim();
    if (seenIds.has(id)) {
      issues.push({ index: i, snippetId: id, reason: 'Duplicate snippet id.' });
      continue;
    }

    if (!record.title || typeof record.title !== 'string' || !record.title.trim()) {
      issues.push({ index: i, snippetId: id, reason: 'Missing or invalid snippet title.' });
      continue;
    }

    let safeFileId: string;
    try {
      safeFileId = sanitizeSnippetFileId(id);
    } catch (err) {
      issues.push({
        index: i,
        snippetId: id,
        reason: err instanceof Error ? err.message : 'Unsafe snippet id.',
      });
      continue;
    }

    seenIds.add(id);

    const normalizedSnippet: Snippet = {
      id,
      title: record.title.trim(),
      language: typeof record.language === 'string' && record.language.trim() ? record.language.trim() : 'text',
      code: typeof record.code === 'string' ? record.code : '',
      codeBlocks: Array.isArray(record.codeBlocks) ? record.codeBlocks : undefined,
      description: typeof record.description === 'string' ? record.description : '',
      category: typeof record.category === 'string' && record.category.trim() ? record.category.trim() : 'General',
      subcategory: typeof record.subcategory === 'string' ? record.subcategory : undefined,
      tags: Array.isArray(record.tags) ? record.tags.filter((t): t is string => typeof t === 'string') : [],
      technology: Array.isArray(record.technology)
        ? record.technology.filter((t): t is string => typeof t === 'string')
        : undefined,
      usage: Array.isArray(record.usage)
        ? record.usage.filter((u): u is string => typeof u === 'string')
        : undefined,
      complexity: record.complexity,
      markdown: typeof record.markdown === 'string' ? record.markdown : undefined,
      version: typeof record.version === 'number' && record.version >= 1 ? record.version : 1,
      createdAt: typeof record.createdAt === 'string' ? record.createdAt : new Date(0).toISOString(),
      updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : new Date(0).toISOString(),
    };

    const content = serializeSnippetToMarkdown(normalizedSnippet);
    artifacts.push({
      id,
      relativePath: `snippets/${safeFileId}.md`,
      content,
      sha256: computeSha256Sync(content),
    });
  }

  // Deterministic ordering by relativePath so manifest hashes are stable across runs
  artifacts.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  const manifestInput = artifacts.map((a) => `${a.relativePath}:${a.sha256}`).join('\n');

  return {
    schemaVersion: LEGACY_MIGRATION_SCHEMA_VERSION,
    dryRun,
    totalInput: rawInput.length,
    validCount: artifacts.length,
    skippedCount: rawInput.length - artifacts.length,
    artifacts,
    issues,
    backupManifestHash: computeSha256Sync(manifestInput),
  };
}
