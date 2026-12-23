/**
 * Command Pattern definitions for markdown formatting toolbar actions
 * and keyboard shortcuts.
 */
export type MarkdownCommand =
  | { readonly kind: 'linePrefix'; readonly id: string; readonly label: string; readonly prefix: string; readonly shortcut?: string }
  | { readonly kind: 'inlineFormat'; readonly id: string; readonly label: string; readonly prefix: string; readonly suffix: string; readonly placeholder?: string; readonly shortcut?: string }
  | { readonly kind: 'insertTemplate'; readonly id: string; readonly label: string; readonly template: 'react' | 'backend' | 'algorithm' };

export const MARKDOWN_COMMANDS: Record<string, MarkdownCommand> = {
  h1: { kind: 'linePrefix', id: 'h1', label: 'Heading 1', prefix: '# ' },
  h2: { kind: 'linePrefix', id: 'h2', label: 'Heading 2', prefix: '## ' },
  h3: { kind: 'linePrefix', id: 'h3', label: 'Heading 3', prefix: '### ' },
  bold: { kind: 'inlineFormat', id: 'bold', label: 'Bold', prefix: '**', suffix: '**', placeholder: 'bold text', shortcut: 'Mod+B' },
  italic: { kind: 'inlineFormat', id: 'italic', label: 'Italic', prefix: '*', suffix: '*', placeholder: 'italic text', shortcut: 'Mod+I' },
  strikethrough: { kind: 'inlineFormat', id: 'strikethrough', label: 'Strikethrough', prefix: '~~', suffix: '~~', placeholder: 'strikethrough' },
  highlight: { kind: 'inlineFormat', id: 'highlight', label: 'Highlight', prefix: '==', suffix: '==', placeholder: 'highlighted text' },
  inlineCode: { kind: 'inlineFormat', id: 'inlineCode', label: 'Inline Code', prefix: '`', suffix: '`', placeholder: 'code' },
  codeBlock: { kind: 'inlineFormat', id: 'codeBlock', label: 'Code Block', prefix: '```typescript\n', suffix: '\n```', placeholder: '// code here' },
  bulletList: { kind: 'linePrefix', id: 'bulletList', label: 'Bullet List', prefix: '- ' },
  orderedList: { kind: 'linePrefix', id: 'orderedList', label: 'Numbered List', prefix: '1. ' },
  taskList: { kind: 'linePrefix', id: 'taskList', label: 'Task Checklist', prefix: '- [ ] ' },
  quote: { kind: 'linePrefix', id: 'quote', label: 'Blockquote', prefix: '> ' },
  divider: { kind: 'inlineFormat', id: 'divider', label: 'Divider', prefix: '\n---\n', suffix: '' },
};
