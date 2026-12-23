import { Clock, HardDrive } from 'lucide-react';
import type { MarkdownViewMode } from './SnippetEditorToolbar';
import { MarkdownViewer } from './MarkdownViewer';

export interface ParsedPreviewMeta {
  language: string;
  category?: string;
  subcategory?: string;
  complexity?: {
    time?: string;
    space?: string;
  };
  tags: string[];
}

export interface SnippetModalPreviewProps {
  markdownView: MarkdownViewMode;
  parsedFromMarkdown: ParsedPreviewMeta | null;
  previewBody: string;
}

export function SnippetModalPreview({
  markdownView,
  parsedFromMarkdown,
  previewBody,
}: SnippetModalPreviewProps) {
  return (
    <div
      className={`flex-1 overflow-y-auto p-6 bg-bg-primary ${
        markdownView === 'split' ? 'border-l border-border-color' : ''
      }`}
    >
      {/* Notion-style Document Header */}
      {parsedFromMarkdown && (
        <div className="mb-4 pb-4 border-b border-border-color flex flex-wrap gap-2 items-center text-xs">
          <span className="badge bg-blue-900/40 text-blue-300 border border-blue-500/50">
            {parsedFromMarkdown.language.toUpperCase()}
          </span>
          {parsedFromMarkdown.category && (
            <span className="badge bg-purple-900/40 text-purple-300 border border-purple-500/50">
              {parsedFromMarkdown.category}
              {parsedFromMarkdown.subcategory ? ` / ${parsedFromMarkdown.subcategory}` : ''}
            </span>
          )}
          {parsedFromMarkdown.complexity?.time && (
            <span className="badge bg-amber-900/40 text-amber-300 border border-amber-500/50 inline-flex items-center gap-1">
              <Clock size={11} /> Time: {parsedFromMarkdown.complexity.time}
            </span>
          )}
          {parsedFromMarkdown.complexity?.space && (
            <span className="badge bg-amber-900/40 text-amber-300 border border-amber-500/50 inline-flex items-center gap-1">
              <HardDrive size={11} /> Space: {parsedFromMarkdown.complexity.space}
            </span>
          )}
          {parsedFromMarkdown.tags.map((t) => (
            <span
              key={t}
              className="badge bg-bg-tertiary text-text-muted border border-border-color"
            >
              #{t}
            </span>
          ))}
        </div>
      )}

      <MarkdownViewer content={previewBody} />
    </div>
  );
}
