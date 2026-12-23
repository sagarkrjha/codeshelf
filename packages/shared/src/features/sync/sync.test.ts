import { test } from 'node:test';
import assert from 'node:assert';
import { mergeSnippets } from './sync';
import type { Snippet } from '../../models/models';

test('mergeSnippets adds new incoming snippets', () => {
  const base: Snippet[] = [
    {
      id: 's1',
      title: 'First Snippet',
      code: 'console.log("1");',
      language: 'javascript',
      tags: [],
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T10:00:00Z',
    },
  ];

  const incoming: Snippet[] = [
    {
      id: 's2',
      title: 'Second Snippet',
      code: 'console.log("2");',
      language: 'javascript',
      tags: [],
      createdAt: '2026-09-24T11:00:00Z',
      updatedAt: '2026-09-24T11:00:00Z',
    },
  ];

  const result = mergeSnippets(base, incoming);
  assert.strictEqual(result.added, 1);
  assert.strictEqual(result.merged.length, 2);
  assert.strictEqual(result.merged[0]?.id, 's2'); // Newer updatedAt first
});

test('mergeSnippets updates existing snippet when incoming is newer', () => {
  const base: Snippet[] = [
    {
      id: 's1',
      title: 'Old Title',
      code: 'console.log("old");',
      language: 'javascript',
      tags: [],
      version: 1,
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T10:00:00Z',
    },
  ];

  const incoming: Snippet[] = [
    {
      id: 's1',
      title: 'Updated Title',
      code: 'console.log("new");',
      language: 'javascript',
      tags: [],
      version: 2,
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T12:00:00Z',
      history: [
        {
          version: 1,
          code: 'console.log("old");',
          changeSummary: 'v1',
          timestamp: '2026-09-24T10:00:00Z',
        },
      ],
    },
  ];

  const result = mergeSnippets(base, incoming);
  assert.strictEqual(result.updated, 1);
  assert.strictEqual(result.merged.length, 1);
  assert.strictEqual(result.merged[0]?.title, 'Updated Title');
  assert.strictEqual(result.merged[0]?.history?.length, 1);
});

test('mergeSnippets keeps existing snippet when base is newer', () => {
  const base: Snippet[] = [
    {
      id: 's1',
      title: 'Newer Base Title',
      code: 'console.log("newer");',
      language: 'javascript',
      tags: [],
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T13:00:00Z',
    },
  ];

  const incoming: Snippet[] = [
    {
      id: 's1',
      title: 'Older Incoming Title',
      code: 'console.log("older");',
      language: 'javascript',
      tags: [],
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T11:00:00Z',
    },
  ];

  const result = mergeSnippets(base, incoming);
  assert.strictEqual(result.unchanged, 1);
  assert.strictEqual(result.merged[0]?.title, 'Newer Base Title');
});

test('mergeSnippets reports conflict and preserves incoming snapshot on equal timestamps with divergent content', () => {
  const base: Snippet[] = [
    {
      id: 's-conflict',
      title: 'Title A',
      code: 'const a = 1;',
      language: 'typescript',
      tags: [],
      version: 2,
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T12:00:00Z',
    },
  ];
  const incoming: Snippet[] = [
    {
      id: 's-conflict',
      title: 'Title B',
      code: 'const b = 2;',
      language: 'typescript',
      tags: [],
      version: 2,
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T12:00:00Z',
    },
  ];

  const result = mergeSnippets(base, incoming);
  assert.strictEqual(result.conflicts.length, 1);
  assert.strictEqual(result.conflicts[0]?.id, 's-conflict');
  assert.strictEqual(result.conflicts[0]?.reason, 'equal_timestamp_divergence');
  assert.ok(result.merged[0]?.history?.some((r) => r.code === 'const b = 2;'));
});

test('mergeSnippets preserves distinct revisions that share the same version number', () => {
  const base: Snippet[] = [
    {
      id: 's-rev',
      title: 'Shared Version',
      code: 'const latest = 3;',
      language: 'typescript',
      tags: [],
      version: 3,
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T13:00:00Z',
      history: [
        { version: 2, code: 'const v2a = 1;', changeSummary: 'device A', timestamp: '2026-09-24T11:00:00Z' },
      ],
    },
  ];
  const incoming: Snippet[] = [
    {
      id: 's-rev',
      title: 'Shared Version',
      code: 'const older = 2;',
      language: 'typescript',
      tags: [],
      version: 2,
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T11:30:00Z',
      history: [
        { version: 2, code: 'const v2b = 2;', changeSummary: 'device B', timestamp: '2026-09-24T11:15:00Z' },
      ],
    },
  ];

  const result = mergeSnippets(base, incoming);
  assert.strictEqual(result.conflicts.length, 0);
  assert.strictEqual(result.merged[0]?.history?.length, 2);
});

test('mergeSnippets preserves distinct metadata revisions with identical code and version', () => {
  const base: Snippet[] = [
    {
      id: 's-meta',
      title: 'Meta Test',
      code: 'const x = 1;',
      language: 'typescript',
      tags: [],
      version: 2,
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T13:00:00Z',
      history: [
        { version: 1, code: 'const x = 1;', description: 'Desc A', changeSummary: 'rename A', timestamp: '2026-09-24T10:00:00Z' },
      ],
    },
  ];
  const incoming: Snippet[] = [
    {
      id: 's-meta',
      title: 'Meta Test',
      code: 'const x = 1;',
      language: 'typescript',
      tags: [],
      version: 2,
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T11:00:00Z',
      history: [
        { version: 1, code: 'const x = 1;', description: 'Desc B', changeSummary: 'rename B', timestamp: '2026-09-24T10:00:00Z' },
      ],
    },
  ];

  const result = mergeSnippets(base, incoming);
  assert.strictEqual(result.merged[0]?.history?.length, 2);
});

test('mergeSnippets honors deletion tombstones and prevents resurrection by older copies', () => {
  const base: Snippet[] = [
    {
      id: 's-del',
      title: 'To Delete',
      code: 'const d = 1;',
      language: 'typescript',
      tags: [],
      createdAt: '2026-09-24T10:00:00Z',
      updatedAt: '2026-09-24T11:00:00Z',
    },
  ];
  const incoming = [
    {
      ...base[0]!,
      deletedAt: '2026-09-24T12:00:00Z',
    },
  ];

  const result = mergeSnippets(base, incoming);
  assert.strictEqual(result.merged.length, 0);
  assert.deepStrictEqual(result.tombstones, ['s-del']);
});

test('three-client simulated sync is idempotent and preserves divergent content without duplicating revisions', () => {
  const origin: Snippet = {
    id: 'shared-1',
    title: 'Origin',
    code: 'export const v = 0;',
    language: 'typescript',
    tags: ['sync'],
    version: 1,
    createdAt: '2026-12-23T10:00:00.000Z',
    updatedAt: '2026-12-23T10:00:00.000Z',
  };

  // Client A edits at t=11:00
  const clientA: Snippet[] = [
    { ...origin, code: 'export const v = 1; // A', version: 2, updatedAt: '2026-12-23T11:00:00.000Z' },
  ];
  // Client B edits concurrently at the exact same timestamp t=11:00
  const clientB: Snippet[] = [
    { ...origin, code: 'export const v = 2; // B', version: 2, updatedAt: '2026-12-23T11:00:00.000Z' },
  ];
  // Client C creates a brand-new snippet offline
  const clientC: Snippet[] = [
    origin,
    {
      id: 'c-new',
      title: 'Client C Snippet',
      code: 'export const c = true;',
      language: 'typescript',
      tags: ['offline'],
      version: 1,
      createdAt: '2026-12-23T10:30:00.000Z',
      updatedAt: '2026-12-23T10:30:00.000Z',
    },
  ];

  const ab = mergeSnippets(clientA, clientB);
  assert.strictEqual(ab.conflicts.length, 1);
  assert.ok(ab.merged[0]?.history?.some((r) => r.code.includes('// B')));

  const abc = mergeSnippets(ab.merged, clientC);
  assert.strictEqual(abc.merged.length, 2);
  assert.ok(abc.merged.some((s) => s.id === 'c-new'));

  // Repeated sync must be idempotent (no duplicate revisions, no new conflicts)
  const repeat = mergeSnippets(abc.merged, abc.merged);
  assert.strictEqual(repeat.conflicts.length, 0);
  const sharedAfter = abc.merged.find((s) => s.id === 'shared-1')!;
  const sharedRepeat = repeat.merged.find((s) => s.id === 'shared-1')!;
  assert.strictEqual(sharedRepeat.history?.length, sharedAfter.history?.length);
});
