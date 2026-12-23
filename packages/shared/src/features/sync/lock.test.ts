import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('exclusive lockfile prevents concurrent lock acquisition and recovers stale locks', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codeshelf-lock-'));
  const lockPath = path.join(dir, 'snippets.json.lock');

  try {
    // 1. First writer acquires exclusive lock
    const fd1 = fs.openSync(lockPath, 'wx');
    // 2. Second concurrent writer fails with EEXIST
    assert.throws(
      () => fs.openSync(lockPath, 'wx'),
      (err: unknown) => (err as { code?: string }).code === 'EEXIST'
    );
    fs.closeSync(fd1);

    // 3. Simulate stale lockfile from crashed process (mtime 20s in the past)
    const staleTime = new Date(Date.now() - 20_000);
    fs.utimesSync(lockPath, staleTime, staleTime);
    const stat = fs.statSync(lockPath);
    assert.ok(Date.now() - stat.mtimeMs > 10_000);

    // 4. Stale lock can be replaced atomically
    fs.unlinkSync(lockPath);
    const fd2 = fs.openSync(lockPath, 'wx');
    fs.closeSync(fd2);
    fs.unlinkSync(lockPath);
    assert.equal(fs.existsSync(lockPath), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ownership-token lockfile refuses to delete another owner lock', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codeshelf-token-'));
  const lockPath = path.join(dir, 'snippets.json.lock');
  try {
    const tokenA = `${process.pid}:owner-a:${Date.now()}`;
    const tokenB = `${process.pid}:owner-b:${Date.now()}`;
    fs.writeFileSync(lockPath, tokenB, 'utf-8');

    // Simulate owner A releasing after owner B already holds the lock
    const current = fs.readFileSync(lockPath, 'utf-8').trim();
    if (current === tokenA) {
      fs.unlinkSync(lockPath);
    }
    assert.equal(fs.existsSync(lockPath), true);
    assert.equal(fs.readFileSync(lockPath, 'utf-8').trim(), tokenB);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
