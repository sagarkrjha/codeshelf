import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MiniGitAdapter,
  UnavailableVersionControlAdapter,
  VersionControlError,
  isVersionControlError,
  planLegacySnippetMigration,
  type MiniGitDriver,
} from './index';

function createStubDriver(): MiniGitDriver {
  return {
    getCapabilities: () => ({
      available: true,
      backend: 'minigit',
      version: '0.0.0-test',
      supportsBranches: true,
      supportsMerge: true,
      supportsRevert: true,
    }),
    initializeWorkspace: async () => {},
    getStatus: async () => ({
      initialized: true,
      head: 'abc123',
      branch: 'main',
      staged: [],
      unstaged: [],
      untracked: [],
      conflicts: [],
    }),
    stageFiles: async () => {},
    unstageFiles: async () => {},
    createCommit: async (_ws, req) => ({
      id: 'commit-1',
      parentIds: [],
      message: req.message,
      author: req.author,
      timestamp: '2026-12-23T00:00:00.000Z',
    }),
    getCommitHistory: async () => [],
    getCommitDetails: async (_ws, id) => ({
      id,
      parentIds: [],
      message: 'init',
      author: { name: 'Test', email: 'test@example.com' },
      timestamp: '2026-12-23T00:00:00.000Z',
      changes: [],
    }),
    getDiff: async () => ({ files: [] }),
    createBranch: async (_ws, name) => ({ name, head: 'abc123', isCurrent: false }),
    listBranches: async () => [{ name: 'main', head: 'abc123', isCurrent: true }],
    switchBranch: async (_ws, name) => ({ name, head: 'abc123', isCurrent: true }),
    mergeBranch: async () => ({ merged: true, conflicts: [] }),
    revertCommit: async (_ws, id, author) => ({
      id: `revert-${id}`,
      parentIds: [id],
      message: `Revert ${id}`,
      author,
      timestamp: '2026-12-23T00:00:00.000Z',
    }),
    resetToCommit: async () => {},
    getCurrentHead: async () => 'abc123',
    verifyRepository: async () => ({ ok: true, issues: [] }),
  };
}

test('UnavailableVersionControlAdapter reports unavailable capabilities and throws structured errors', async () => {
  const adapter = new UnavailableVersionControlAdapter('No native binary');
  const caps = adapter.getCapabilities();
  assert.equal(caps.available, false);
  assert.equal(caps.backend, 'unavailable');
  assert.equal(caps.reason, 'No native binary');

  await assert.rejects(
    () => adapter.getStatus(),
    (err: unknown) => isVersionControlError(err) && err.code === 'UNAVAILABLE' && err.recoverable
  );
});

test('MiniGitAdapter rejects path traversal and invalid inputs before calling driver', async () => {
  const adapter = new MiniGitAdapter(createStubDriver());

  await assert.rejects(
    () => adapter.getStatus(''),
    (err: unknown) => err instanceof VersionControlError && err.code === 'INVALID_INPUT'
  );

  for (const badPath of ['../secret.md', '/etc/passwd', 'C:\\Windows\\system32', 'snippets/../../a.md']) {
    await assert.rejects(
      () => adapter.stageFiles('/tmp/ws', [badPath]),
      (err: unknown) => err instanceof VersionControlError && err.code === 'PATH_OUTSIDE_WORKSPACE'
    );
  }

  await assert.rejects(
    () => adapter.createBranch('/tmp/ws', 'bad branch/../name'),
    (err: unknown) => err instanceof VersionControlError && err.code === 'INVALID_INPUT'
  );

  await assert.rejects(
    () => adapter.createCommit('/tmp/ws', { message: '   ', author: { name: 'A', email: 'a@b.com' } }),
    (err: unknown) => err instanceof VersionControlError && err.code === 'INVALID_INPUT'
  );

  // Valid calls succeed
  const commit = await adapter.createCommit('/tmp/ws', {
    message: 'feat: initial snapshot',
    author: { name: 'Dev', email: 'dev@codeshelf.local' },
  });
  assert.equal(commit.id, 'commit-1');
  await adapter.stageFiles('/tmp/ws', ['snippets/abc-123.md']);
});

test('planLegacySnippetMigration is deterministic, idempotent, and handles invalid/duplicate entries', () => {
  const input = [
    {
      id: 'b-snippet',
      title: 'Binary Search',
      language: 'typescript',
      code: 'function search() { return 0; }',
      description: 'O(log n) search — 日本語 OK',
      category: 'Algorithms',
      tags: ['search'],
      version: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    },
    {
      id: 'a-snippet',
      title: 'Quick Sort',
      language: 'python',
      code: 'def qsort(xs):\n  return xs',
      description: 'Divide and conquer',
      category: 'Algorithms',
      tags: ['sort'],
      version: 2,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-03T00:00:00.000Z',
    },
    // Duplicate ID
    { id: 'a-snippet', title: 'Duplicate', language: 'python', code: '' },
    // Missing title
    { id: 'no-title', title: '   ', language: 'js', code: '' },
    // Not an object
    null,
  ];

  const plan1 = planLegacySnippetMigration(input, { dryRun: true });
  const plan2 = planLegacySnippetMigration(input, { dryRun: true });

  assert.equal(plan1.dryRun, true);
  assert.equal(plan1.totalInput, 5);
  assert.equal(plan1.validCount, 2);
  assert.equal(plan1.skippedCount, 3);
  assert.equal(plan1.issues.length, 3);
  assert.deepEqual(
    plan1.artifacts.map((a) => a.relativePath),
    ['snippets/a-snippet.md', 'snippets/b-snippet.md']
  );
  assert.equal(plan1.backupManifestHash, plan2.backupManifestHash);
  assert.match(plan1.artifacts[1]!.content, /日本語 OK/);
});

test('planLegacySnippetMigration rejects non-array payloads safely', () => {
  const plan = planLegacySnippetMigration({ broken: true });
  assert.equal(plan.validCount, 0);
  assert.equal(plan.issues.length, 1);
  assert.equal(plan.issues[0]!.index, -1);
});
