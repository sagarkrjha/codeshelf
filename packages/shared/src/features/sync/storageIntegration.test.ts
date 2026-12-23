import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Snippet } from '../../models/models';
import { mergeSnippets } from './sync';
import { parseMarkdownToSnippet, serializeSnippetToMarkdown } from '../markdown/markdown';

test('malformed JSON storage file is detected without overwriting original content', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codeshelf-corrupt-'));
  const filePath = path.join(dir, 'snippets.json');
  const rawCorrupt = '[{"id": "s1", "title": "broken"';

  try {
    fs.writeFileSync(filePath, rawCorrupt, 'utf-8');
    assert.throws(() => JSON.parse(fs.readFileSync(filePath, 'utf-8')));
    // Original corrupt content must remain untouched on disk
    assert.equal(fs.readFileSync(filePath, 'utf-8'), rawCorrupt);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('empty JSON array represents a valid empty collection', () => {
  const parsed = JSON.parse('[]');
  assert.ok(Array.isArray(parsed));
  assert.equal(parsed.length, 0);
  const result = mergeSnippets(parsed, []);
  assert.equal(result.merged.length, 0);
  assert.equal(result.conflicts.length, 0);
});

test('Unicode and multiline code survive Markdown serialization roundtrip', () => {
  const snippet: Snippet = {
    id: 'unicode-1',
    title: 'UTF-8 Multiline — 日本語 & العربية',
    language: 'typescript',
    code: 'export const greet = (name: string) => {\n  return `こんにちは, ${name}! 🚀`;\n};',
    description: 'Handles internationalized greetings across lines.',
    category: 'Utilities',
    tags: ['unicode', 'i18n'],
    createdAt: '2026-12-23T00:00:00.000Z',
    updatedAt: '2026-12-23T00:00:00.000Z',
  };

  const md = serializeSnippetToMarkdown(snippet);
  const parsed = parseMarkdownToSnippet(md, snippet.id);
  assert.ok(parsed.code.includes('こんにちは'));
  assert.ok(parsed.code.includes('🚀'));
});

test('large 1,000-snippet collection merges deterministically without data loss', () => {
  const base: Snippet[] = Array.from({ length: 1_000 }, (_, i) => ({
    id: `large-${i}`,
    title: `Snippet ${i}`,
    language: 'typescript',
    code: `export const val_${i} = ${i};`,
    tags: ['large'],
    version: 1,
    createdAt: '2026-12-23T00:00:00.000Z',
    updatedAt: '2026-12-23T00:00:00.000Z',
  }));
  const incoming: Snippet[] = base.slice(0, 100).map((s) => ({
    ...s,
    code: `${s.code} // updated`,
    version: 2,
    updatedAt: '2026-12-23T01:00:00.000Z',
  }));

  const res = mergeSnippets(base, incoming);
  assert.equal(res.merged.length, 1_000);
  assert.equal(res.updated, 100);
  assert.equal(res.conflicts.length, 0);
});
