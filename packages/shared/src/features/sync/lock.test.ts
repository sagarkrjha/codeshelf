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

test('two competing child processes cannot both hold the exclusive lockfile simultaneously', async () => {
  const { spawn } = await import('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codeshelf-mp-'));
  const lockPath = path.join(dir, 'snippets.json.lock');
  const worker = `
    const fs = require('node:fs');
    const lockPath = process.argv[1];
    try {
      const fd = fs.openSync(lockPath, 'wx');
      fs.writeFileSync(fd, String(process.pid), 'utf-8');
      setTimeout(() => {
        fs.closeSync(fd);
        process.stdout.write('ACQUIRED');
        process.exit(0);
      }, 120);
    } catch (e) {
      if (e && e.code === 'EEXIST') {
        process.stdout.write('EEXIST');
        process.exit(0);
      }
      process.stderr.write(String(e));
      process.exit(1);
    }
  `;

  const runWorker = () =>
    new Promise<string>((resolve, reject) => {
      const child = spawn(process.execPath, ['-e', worker, lockPath], { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      let err = '';
      child.stdout.on('data', (d) => (out += String(d)));
      child.stderr.on('data', (d) => (err += String(d)));
      child.on('error', reject);
      child.on('close', (code) => {
        if (code !== 0) reject(new Error(err || `Worker exited with ${code}`));
        else resolve(out.trim());
      });
    });

  try {
    const results = (await Promise.all([runWorker(), runWorker()])).sort();
    assert.deepEqual(results, ['ACQUIRED', 'EEXIST']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
