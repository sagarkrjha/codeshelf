import { ExternalLink, AlertTriangle, HelpCircle } from 'lucide-react';
import type { Snippet } from '@codeshelf/shared';

export interface SnippetContextCardProps {
  snippet: Pick<Snippet, 'problemStatement' | 'limitations' | 'sourceUrl'>;
}

function isSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

/**
 * Displays structured engineering context (problem solved, limitations, and source URL).
 */
export function SnippetContextCard({ snippet }: SnippetContextCardProps) {
  const safeUrl = isSafeExternalUrl(snippet.sourceUrl);
  if (!snippet.problemStatement && !snippet.limitations && !safeUrl) {
    return null;
  }

  return (
    <div className="rounded-lg border border-border-color bg-bg-secondary/70 p-3 flex flex-col gap-2 text-xs">
      {snippet.problemStatement && (
        <div className="flex items-start gap-2">
          <HelpCircle size={13} className="text-accent shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-text-main">Problem: </span>
            <span className="text-text-muted">{snippet.problemStatement}</span>
          </div>
        </div>
      )}

      {snippet.limitations && (
        <div className="flex items-start gap-2">
          <AlertTriangle size={13} className="text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-text-main">Limitations: </span>
            <span className="text-text-muted">{snippet.limitations}</span>
          </div>
        </div>
      )}

      {safeUrl && (
        <div className="flex items-center gap-2">
          <ExternalLink size={13} className="text-text-muted shrink-0" />
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline truncate"
          >
            {safeUrl}
          </a>
        </div>
      )}
    </div>
  );
}
