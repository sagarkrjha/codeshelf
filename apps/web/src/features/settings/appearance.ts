import type { CodeShelfConfig } from '@codeshelf/shared';

export type ColorSchemeId = 'blue' | 'emerald' | 'violet' | 'amber' | 'rose' | 'cyan';

export interface ColorSchemeOption {
  id: ColorSchemeId;
  label: string;
  accent: string;
  accentHover: string;
  tagText: string;
}

export const COLOR_SCHEMES: ColorSchemeOption[] = [
  { id: 'blue', label: 'Ocean Blue', accent: '#3b82f6', accentHover: '#2563eb', tagText: '#58a6ff' },
  { id: 'emerald', label: 'Emerald', accent: '#10b981', accentHover: '#059669', tagText: '#34d399' },
  { id: 'violet', label: 'Violet', accent: '#8b5cf6', accentHover: '#7c3aed', tagText: '#a78bfa' },
  { id: 'amber', label: 'Amber', accent: '#f59e0b', accentHover: '#d97706', tagText: '#fbbf24' },
  { id: 'rose', label: 'Rose', accent: '#f43f5e', accentHover: '#e11d48', tagText: '#fb7185' },
  { id: 'cyan', label: 'Cyan', accent: '#06b6d4', accentHover: '#0891b2', tagText: '#22d3ee' },
];

export const FONT_FAMILY_OPTIONS = [
  { label: 'System Mono', value: "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" },
  { label: 'JetBrains Mono', value: "'JetBrains Mono', ui-monospace, monospace" },
  { label: 'Fira Code', value: "'Fira Code', ui-monospace, monospace" },
  { label: 'Cascadia Code', value: "'Cascadia Code', ui-monospace, monospace" },
  { label: 'Consolas', value: "Consolas, 'Courier New', monospace" },
];

export function resolveEffectiveTheme(theme?: CodeShelfConfig['theme']): 'dark' | 'light' {
  if (theme === 'light' || theme === 'dark') return theme;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

export function applyAppearanceSettings(config: CodeShelfConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  const effectiveTheme = resolveEffectiveTheme(config.theme);
  root.setAttribute('data-theme', effectiveTheme);
  root.style.colorScheme = effectiveTheme;

  const schemeId = (config.colorScheme || 'blue') as ColorSchemeId;
  root.setAttribute('data-color-scheme', schemeId);

  const scheme = COLOR_SCHEMES.find((s) => s.id === schemeId) || COLOR_SCHEMES[0]!;
  root.style.setProperty('--accent', scheme.accent);
  root.style.setProperty('--accent-hover', scheme.accentHover);
  root.style.setProperty('--tag-text', scheme.tagText);
  root.style.setProperty('--color-accent', scheme.accent);
  root.style.setProperty('--color-accent-hover', scheme.accentHover);
  root.style.setProperty('--color-tag-text', scheme.tagText);

  const fontSize = config.editor?.fontSize ?? 14;
  root.style.setProperty('--code-font-size', `${fontSize}px`);
  root.style.setProperty('--font-size-base', `${Math.max(12, Math.min(18, fontSize))}px`);

  if (config.editor?.fontFamily) {
    root.style.setProperty('--code-font-family', config.editor.fontFamily);
  } else {
    root.style.removeProperty('--code-font-family');
  }

  root.style.setProperty('--code-tab-size', String(config.editor?.tabSize ?? 2));
  root.style.setProperty('--code-word-wrap', config.editor?.wordWrap === false ? 'pre' : 'pre-wrap');
}
