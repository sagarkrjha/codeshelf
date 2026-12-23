import { useCallback, type KeyboardEvent, type RefObject } from 'react';

export interface UseMarkdownFormattingOptions {
  markdown: string;
  setMarkdown: (value: string) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

/**
 * Facade hook encapsulating markdown textarea formatting commands and shortcuts.
 */
export function useMarkdownFormatting({
  markdown,
  setMarkdown,
  textareaRef,
}: UseMarkdownFormattingOptions) {
  const insertFormatting = useCallback(
    (prefix: string, suffix = '', placeholder = '') => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selected = markdown.slice(start, end) || placeholder;
      const replacement = `${prefix}${selected}${suffix}`;
      const next = markdown.slice(0, start) + replacement + markdown.slice(end);
      setMarkdown(next);

      requestAnimationFrame(() => {
        textarea.focus();
        const cursorStart = start + prefix.length;
        const cursorEnd = cursorStart + selected.length;
        textarea.setSelectionRange(cursorStart, cursorEnd);
      });
    },
    [markdown, setMarkdown, textareaRef]
  );

  const insertLinePrefix = useCallback(
    (prefix: string) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const lineStart = markdown.lastIndexOf('\n', start - 1) + 1;
      const next = markdown.slice(0, lineStart) + prefix + markdown.slice(lineStart);
      setMarkdown(next);

      requestAnimationFrame(() => {
        textarea.focus();
        const cursor = start + prefix.length;
        textarea.setSelectionRange(cursor, cursor);
      });
    },
    [markdown, setMarkdown, textareaRef]
  );

  const handleShortcutKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>): boolean => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        insertFormatting('**', '**', 'bold text');
        return true;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        insertFormatting('*', '*', 'italic text');
        return true;
      }
      return false;
    },
    [insertFormatting]
  );

  const handleEditorKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      if (handleShortcutKeyDown(e)) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;

        if (e.shiftKey) {
          const lineStart = markdown.lastIndexOf('\n', start - 1) + 1;
          if (markdown.startsWith('  ', lineStart)) {
            setMarkdown(markdown.substring(0, lineStart) + markdown.substring(lineStart + 2));
            setTimeout(() => {
              textarea.focus();
              textarea.setSelectionRange(Math.max(start - 2, lineStart), Math.max(end - 2, lineStart));
            }, 0);
          }
        } else {
          setMarkdown(markdown.substring(0, start) + '  ' + markdown.substring(end));
          setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(start + 2, start + 2);
          }, 0);
        }
        return;
      }

      if (e.key === 'Enter') {
        const start = textarea.selectionStart;
        const lineStart = markdown.lastIndexOf('\n', start - 1) + 1;
        const line = markdown.substring(lineStart, start);

        const bulletMatch = line.match(/^(\s*)([-*+] )/);
        const numMatch = line.match(/^(\s*)(\d+)\. /);
        const taskMatch = line.match(/^(\s*)(- \[[ xX]\] )/);

        const continueList = (empty: boolean, prefix: string) => {
          e.preventDefault();
          if (empty) {
            setMarkdown(markdown.substring(0, lineStart) + markdown.substring(start));
            setTimeout(() => {
              textarea.focus();
              textarea.setSelectionRange(lineStart, lineStart);
            }, 0);
          } else {
            setMarkdown(markdown.substring(0, start) + '\n' + prefix + markdown.substring(start));
            setTimeout(() => {
              textarea.focus();
              textarea.setSelectionRange(start + 1 + prefix.length, start + 1 + prefix.length);
            }, 0);
          }
        };

        if (taskMatch) {
          continueList(line.trim() === '- [ ]' || line.trim() === '- [x]', taskMatch[1] + '- [ ] ');
          return;
        }
        if (numMatch && numMatch[1] !== undefined && numMatch[2] !== undefined) {
          const num = parseInt(numMatch[2], 10);
          continueList(line.trim() === `${num}.`, `${numMatch[1]}${num + 1}. `);
          return;
        }
        if (bulletMatch && bulletMatch[1] !== undefined && bulletMatch[2] !== undefined) {
          continueList(line.trim() === bulletMatch[2].trim(), bulletMatch[1] + bulletMatch[2]);
        }
      }
    },
    [markdown, setMarkdown, textareaRef, handleShortcutKeyDown]
  );

  return { insertFormatting, insertLinePrefix, handleShortcutKeyDown, handleEditorKeyDown };
}
