import os from 'node:os';
import { performance } from 'node:perf_hooks';
import type { Snippet } from './models/models';
import { findDuplicateSnippets, rankSnippetsByQuery } from './features/similarity';
import { mergeSnippets } from './features/sync/sync';
import { parseMarkdownToSnippet, serializeSnippetToMarkdown } from './features/markdown/markdown';

const LANGUAGES = ['typescript', 'python', 'rust', 'go', 'sql', 'javascript'] as const;
const CATEGORIES = ['Algorithms', 'React', 'Backend', 'Database', 'DevOps', 'Security'] as const;

function buildCorpus(count: number): Snippet[] {
  const out: Snippet[] = [];
  const base = Date.UTC(2026, 0, 1);
  for (let i = 0; i < count; i++) {
    const lang = LANGUAGES[i % LANGUAGES.length]!;
    const cat = CATEGORIES[i % CATEGORIES.length]!;
    const ts = new Date(base + i * 60_000).toISOString();
    out.push({
      id: `bench-${i}`,
      title: `${cat} Helper ${i} (${lang})`,
      language: lang,
      category: cat,
      tags: [lang, cat.toLowerCase(), i % 5 === 0 ? 'performance' : 'utility'],
      description: `Reusable ${cat.toLowerCase()} implementation number ${i} written in ${lang}.`,
      code: `export function helper_${i}(input: string): string {\n  // ${cat} logic for item ${i}\n  return input.trim() + '_${i}';\n}\n`,
      version: 1,
      createdAt: ts,
      updatedAt: ts,
    });
  }
  return out;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx]!;
}

function measure(label: string, iterations: number, fn: () => void): void {
  const samples: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    fn();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  const p50 = percentile(samples, 50).toFixed(2);
  const p95 = percentile(samples, 95).toFixed(2);
  const heapMb = (process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(1);
  console.log(`${label.padEnd(42)} p50=${p50}ms  p95=${p95}ms  heap=${heapMb}MB`);
}

const CORPUS_SIZE = Number(process.argv[2] || process.env.BENCH_SIZE || 10_000);
console.log(`CodeShelf Benchmark (${CORPUS_SIZE.toLocaleString()} snippets)`);
console.log(`Node ${process.version} | ${os.platform()} ${os.arch()} | ${os.cpus()[0]?.model ?? 'CPU'}`);
console.log('');

const corpus = buildCorpus(CORPUS_SIZE);
const incomingCount = Math.max(100, Math.floor(CORPUS_SIZE * 0.1));
const incoming = corpus.slice(0, incomingCount).map((s, idx) =>
  idx % 2 === 0
    ? { ...s, code: `${s.code}\n// updated\n`, updatedAt: new Date(Date.UTC(2026, 5, 1) + idx * 1000).toISOString() }
    : s
);

measure(`rankSnippetsByQuery (${CORPUS_SIZE.toLocaleString()} snippets)`, 10, () => {
  rankSnippetsByQuery('react performance helper', corpus);
});

measure(`mergeSnippets (${CORPUS_SIZE} base + ${incomingCount} incoming)`, 5, () => {
  mergeSnippets(corpus, incoming);
});

const dupSample = corpus.slice(0, Math.min(CORPUS_SIZE, 1_000));
measure(`findDuplicateSnippets (${dupSample.length} snippets)`, 3, () => {
  findDuplicateSnippets(dupSample);
});

const sample = corpus[42]!;
measure('serialize+parse Markdown (100x)', 10, () => {
  for (let i = 0; i < 100; i++) {
    parseMarkdownToSnippet(serializeSnippetToMarkdown(sample));
  }
});
