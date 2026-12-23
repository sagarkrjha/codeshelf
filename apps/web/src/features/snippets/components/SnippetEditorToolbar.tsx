import {
  Heading1,
  Heading2,
  Heading3,
  Bold,
  Italic,
  Strikethrough,
  Highlighter,
  Code,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Table,
  Minus,
  Edit3,
  Columns,
  Eye,
} from 'lucide-react';

export type MarkdownViewMode = 'edit' | 'split' | 'preview';

export interface SnippetEditorToolbarProps {
  markdownView: MarkdownViewMode;
  onSetMarkdownView: (mode: MarkdownViewMode) => void;
  insertLinePrefix: (prefix: string) => void;
  insertFormatting: (prefix: string, suffix?: string, placeholder?: string) => void;
  onInsertTemplate: (type: 'react' | 'backend' | 'algorithm') => void;
}

export function SnippetEditorToolbar({
  markdownView,
  onSetMarkdownView,
  insertLinePrefix,
  insertFormatting,
  onInsertTemplate,
}: SnippetEditorToolbarProps) {
  return (
    <div className="px-3.5 py-1.5 border-b border-border-color bg-bg-secondary flex items-center justify-between gap-2 flex-wrap shrink-0">
      {/* Formatting Tools */}
      <div className="flex items-center gap-1 flex-wrap">
        {/* Headings */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertLinePrefix('# ')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Heading 1 (# )"
        >
          <Heading1 size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertLinePrefix('## ')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Heading 2 (## )"
        >
          <Heading2 size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertLinePrefix('### ')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Heading 3 (### )"
        >
          <Heading3 size={15} />
        </button>

        <span className="w-px h-4 bg-border-color mx-1" />

        {/* Inline styles */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertFormatting('**', '**', 'bold text')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Bold (Ctrl+B)"
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertFormatting('*', '*', 'italic text')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Italic (Ctrl+I)"
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertFormatting('~~', '~~', 'strikethrough')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Strikethrough (~~text~~)"
        >
          <Strikethrough size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertFormatting('==', '==', 'highlighted text')}
          className="p-1 rounded text-amber-400/80 hover:text-amber-300 hover:bg-bg-tertiary"
          title="Highlight text (==text==)"
        >
          <Highlighter size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertFormatting('`', '`', 'code')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary font-mono text-xs px-1.5"
          title="Inline code (`code`)"
        >
          &lt;/&gt;
        </button>

        <span className="w-px h-4 bg-border-color mx-1" />

        {/* Code block */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertFormatting('```typescript\n', '\n```', '// code here')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Code Block (```lang)"
        >
          <Code size={15} />
        </button>

        {/* Lists */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertLinePrefix('- ')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Bullet List (- )"
        >
          <List size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertLinePrefix('1. ')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Numbered List (1. )"
        >
          <ListOrdered size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertLinePrefix('- [ ] ')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Task Checklist (- [ ])"
        >
          <CheckSquare size={15} />
        </button>

        <span className="w-px h-4 bg-border-color mx-1" />

        {/* Quote, Table, Divider */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertLinePrefix('> ')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Blockquote (> )"
        >
          <Quote size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            insertFormatting(
              '\n| Column 1 | Column 2 |\n| :--- | :--- |\n| Value 1 | Value 2 |\n',
              ''
            )
          }
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Markdown Table"
        >
          <Table size={15} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertFormatting('\n---\n')}
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary"
          title="Divider (---)"
        >
          <Minus size={15} />
        </button>

        <span className="w-px h-4 bg-border-color mx-1" />

        {/* Insert Templates */}
        <div className="flex items-center gap-1 text-xs text-text-muted">
          <span>Templates:</span>
          <button
            type="button"
            onClick={() => onInsertTemplate('algorithm')}
            className="px-1.5 py-0.5 rounded bg-bg-tertiary hover:text-text-main text-[0.7rem]"
          >
            Algorithm
          </button>
          <button
            type="button"
            onClick={() => onInsertTemplate('react')}
            className="px-1.5 py-0.5 rounded bg-bg-tertiary hover:text-text-main text-[0.7rem]"
          >
            React
          </button>
          <button
            type="button"
            onClick={() => onInsertTemplate('backend')}
            className="px-1.5 py-0.5 rounded bg-bg-tertiary hover:text-text-main text-[0.7rem]"
          >
            API
          </button>
        </div>
      </div>

      {/* View Mode Controls: Edit | Split | Preview */}
      <div className="flex items-center bg-bg-primary p-0.5 rounded border border-border-color shrink-0">
        <button
          type="button"
          onClick={() => onSetMarkdownView('edit')}
          className={`text-xs px-2 py-0.5 rounded font-medium transition-colors ${
            markdownView === 'edit'
              ? 'bg-accent text-white shadow-xs'
              : 'text-text-muted hover:text-text-main'
          }`}
          title="Full editor view"
        >
          <Edit3 size={12} className="inline mr-1" /> Edit
        </button>
        <button
          type="button"
          onClick={() => onSetMarkdownView('split')}
          className={`text-xs px-2 py-0.5 rounded font-medium transition-colors ${
            markdownView === 'split'
              ? 'bg-accent text-white shadow-xs'
              : 'text-text-muted hover:text-text-main'
          }`}
          title="Side-by-side editor and live preview"
        >
          <Columns size={12} className="inline mr-1" /> Split
        </button>
        <button
          type="button"
          onClick={() => onSetMarkdownView('preview')}
          className={`text-xs px-2 py-0.5 rounded font-medium transition-colors ${
            markdownView === 'preview'
              ? 'bg-accent text-white shadow-xs'
              : 'text-text-muted hover:text-text-main'
          }`}
          title="Full preview view"
        >
          <Eye size={12} className="inline mr-1" /> Preview
        </button>
      </div>
    </div>
  );
}
