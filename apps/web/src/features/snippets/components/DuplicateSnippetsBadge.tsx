import { useMemo } from 'react';
import { findDuplicateSnippets, type Snippet } from '@codeshelf/shared';

export interface DuplicateSnippetsBadgeProps {
  snippets: Snippet[];
  threshold?: number;
  onSelectDuplicate?: (primaryId: string, duplicateId: string) => void;
}

/**
 * Compact badge surfacing exact and near-duplicate snippets detected via `findDuplicateSnippets`.
 */
export function DuplicateSnippetsBadge({
  snippets,
  threshold = 0.85,
  onSelectDuplicate,
}: DuplicateSnippetsBadgeProps) {
  const duplicates = useMemo(
    () => findDuplicateSnippets(snippets, threshold),
    [snippets, threshold]
  );

  if (duplicates.length === 0) return null;

  const first = duplicates[0]!;
  return (
    <button
      type="button"
      onClick={() => onSelectDuplicate?.(first.primaryId, first.duplicateId)}
      className="badge bg-amber-900/30 text-amber-300 border border-amber-500/40 text-[11px] px-2 py-0.5 cursor-pointer hover:bg-amber-900/50 transition-colors"
      title={`Detected ${duplicates.length} duplicate snippet pair(s)`}
    >
      {duplicates.length} duplicate{duplicates.length === 1 ? '' : 's'}
    </button>
  );
}
