import DOMPurify from 'dompurify';

/**
 * Sanitizes HTML produced by Markdown renderers using DOMPurify.
 * Preserves CodeShelf code-block copy button attributes and SVG icons.
 */
export function sanitizeHtml(dirty: string): string {
  if (!dirty) return '';
  return DOMPurify.sanitize(dirty, {
    ADD_ATTR: ['target', 'rel', 'data-code', 'data-lang'],
  });
}
