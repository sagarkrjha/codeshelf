import type { DiffLine } from "./diff";

export interface Budget {
  work: number;
  maxWork: number;
}

export interface Snapshot {
  d: number;
  values: Int32Array;
}

export interface DiffBuffers {
  forward: Int32Array;
  reverse: Int32Array;
}

export interface Split {
  x: number;
  y: number;
}

export function consumeWork(budget: Budget): boolean {
  if (budget.work >= budget.maxWork) return false;
  budget.work++;
  return true;
}

export function emitReplacement(
  a: string[],
  a0: number,
  a1: number,
  b: string[],
  b0: number,
  b1: number,
  out: DiffLine[],
): void {
  for (let i = a0; i < a1; i++) {
    out.push({
      type: "removed",
      text: a[i] ?? "",
      oldLineNumber: i + 1,
    });
  }

  for (let j = b0; j < b1; j++) {
    out.push({
      type: "added",
      text: b[j] ?? "",
      newLineNumber: j + 1,
    });
  }
}

/**
 * Compact-trace Myers algorithm for small subproblems.
 *
 * Each snapshot stores only the active diagonal range [-d, d],
 * rather than the entire global frontier.
 */
export function compactMyers(
  a: string[],
  aIds: Int32Array,
  a0: number,
  a1: number,
  b: string[],
  bIds: Int32Array,
  b0: number,
  b1: number,
  out: DiffLine[],
  budget: Budget,
): void {
  const n = a1 - a0;
  const m = b1 - b0;
  const max = n + m;

  // A full working frontier is reused; only compact snapshots persist.
  const offset = max + 1;
  const v = new Int32Array(2 * max + 3);
  v[offset + 1] = 0;

  const trace: Snapshot[] = [];
  let finalD = 0;
  let finished = false;

  for (let d = 0; d <= max; d++) {
    for (let k = -d; k <= d; k += 2) {
      if (!consumeWork(budget)) {
        emitReplacement(a, a0, a1, b, b0, b1, out);
        return;
      }

      let x: number;

      const vPrev = v[offset + k - 1] ?? 0;
      const vNext = v[offset + k + 1] ?? 0;

      if (
        k === -d ||
        (k !== d && vPrev < vNext)
      ) {
        x = vNext;
      } else {
        x = vPrev + 1;
      }

      let y = x - k;

      // Hot loop: compare integer IDs directly and hoist work budget check outside
      while (x < n && y < m && aIds[a0 + x] === bIds[b0 + y]) {
        x++;
        y++;
      }

      v[offset + k] = x;

      if (x >= n && y >= m) {
        finalD = d;
        finished = true;
        break;
      }
    }

    // Save only diagonals that are active at this edit distance.
    const values = new Int32Array(2 * d + 1);
    for (let k = -d; k <= d; k += 2) {
      values[k + d] = v[offset + k] ?? 0;
    }

    trace.push({ d, values });

    if (finished) break;
  }

  let x = n;
  let y = m;
  const reversed: DiffLine[] = [];

  const get = (snapshot: Snapshot, k: number): number => {
    if (k < -snapshot.d || k > snapshot.d) return 0;
    return snapshot.values[k + snapshot.d] ?? 0;
  };

  for (let d = finalD; d > 0; d--) {
    const prev = trace[d - 1];
    if (!prev) continue;
    const k = x - y;

    let prevK: number;

    if (
      k === -d ||
      (k !== d &&
        get(prev, k - 1) < get(prev, k + 1))
    ) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }

    const prevX = get(prev, prevK);
    const prevY = prevX - prevK;

    while (
      x > prevX &&
      y > prevY &&
      aIds[a0 + x - 1] === bIds[b0 + y - 1]
    ) {
      reversed.push({
        type: "unchanged",
        text: a[a0 + x - 1] ?? "",
        oldLineNumber: a0 + x,
        newLineNumber: b0 + y,
      });
      x--;
      y--;
    }

    if (x === prevX) {
      reversed.push({
        type: "added",
        text: b[b0 + y - 1] ?? "",
        newLineNumber: b0 + y,
      });
      y--;
    } else {
      reversed.push({
        type: "removed",
        text: a[a0 + x - 1] ?? "",
        oldLineNumber: a0 + x,
      });
      x--;
    }
  }

  while (
    x > 0 &&
    y > 0 &&
    aIds[a0 + x - 1] === bIds[b0 + y - 1]
  ) {
    reversed.push({
      type: "unchanged",
      text: a[a0 + x - 1] ?? "",
      oldLineNumber: a0 + x,
      newLineNumber: b0 + y,
    });
    x--;
    y--;
  }

  // Remaining leading edits, if any.
  while (x > 0) {
    reversed.push({
      type: "removed",
      text: a[a0 + x - 1] ?? "",
      oldLineNumber: a0 + x,
    });
    x--;
  }

  while (y > 0) {
    reversed.push({
      type: "added",
      text: b[b0 + y - 1] ?? "",
      newLineNumber: b0 + y,
    });
    y--;
  }

  reversed.reverse();
  out.push(...reversed);
}

/**
 * Bidirectional Myers search.
 *
 * Searches from both ends and returns an overlap point.
 * Reuses pre-allocated scratch buffers across recursive calls.
 */
export function bisect(
  aIds: Int32Array,
  a0: number,
  a1: number,
  bIds: Int32Array,
  b0: number,
  b1: number,
  budget: Budget,
  buffers: DiffBuffers,
): Split | null {
  const n = a1 - a0;
  const m = b1 - b0;
  const maxD = Math.ceil((n + m) / 2);
  const offset = maxD + 1;
  const length = 2 * maxD + 3;

  const forward = buffers.forward;
  const reverse = buffers.reverse;

  // Wipe only the active slice [-maxD - 1, maxD + 1] per invocation
  forward.fill(-1, 0, length);
  reverse.fill(-1, 0, length);
  forward[offset + 1] = 0;
  reverse[offset + 1] = 0;

  const delta = n - m;
  const odd = delta % 2 !== 0;

  let forwardStart = 0;
  let forwardEnd = 0;
  let reverseStart = 0;
  let reverseEnd = 0;

  for (let d = 0; d <= maxD; d++) {
    // Forward search.
    for (
      let k = -d + forwardStart;
      k <= d - forwardEnd;
      k += 2
    ) {
      if (!consumeWork(budget)) return null;

      const index = offset + k;
      let x: number;

      const fPrev = forward[index - 1] ?? -1;
      const fNext = forward[index + 1] ?? -1;

      if (
        k === -d ||
        (k !== d && fPrev < fNext)
      ) {
        x = fNext;
      } else {
        x = fPrev + 1;
      }

      let y = x - k;

      // Hot loop: compare integer IDs directly and hoist work budget check outside
      while (x < n && y < m && aIds[a0 + x] === bIds[b0 + y]) {
        x++;
        y++;
      }

      forward[index] = x;

      if (x > n) {
        forwardEnd += 2;
      } else if (y > m) {
        forwardStart += 2;
      } else if (odd) {
        const reverseK = delta - k;
        const reverseIndex = offset + reverseK;

        if (
          reverseIndex >= 0 &&
          reverseIndex < length &&
          reverse[reverseIndex] !== undefined &&
          reverse[reverseIndex] !== -1
        ) {
          const revVal = reverse[reverseIndex] ?? 0;
          const reverseX = n - revVal;

          if (x >= reverseX) return { x, y };
        }
      }
    }

    // Reverse search, measuring coordinates from the end.
    for (
      let k = -d + reverseStart;
      k <= d - reverseEnd;
      k += 2
    ) {
      if (!consumeWork(budget)) return null;

      const index = offset + k;
      let x: number;

      const rPrev = reverse[index - 1] ?? -1;
      const rNext = reverse[index + 1] ?? -1;

      if (
        k === -d ||
        (k !== d && rPrev < rNext)
      ) {
        x = rNext;
      } else {
        x = rPrev + 1;
      }

      let y = x - k;

      // Hot loop: compare integer IDs directly and hoist work budget check outside
      while (
        x < n &&
        y < m &&
        aIds[a1 - x - 1] === bIds[b1 - y - 1]
      ) {
        x++;
        y++;
      }

      reverse[index] = x;

      if (x > n) {
        reverseEnd += 2;
      } else if (y > m) {
        reverseStart += 2;
      } else if (!odd) {
        const forwardK = delta - k;
        const forwardIndex = offset + forwardK;

        if (
          forwardIndex >= 0 &&
          forwardIndex < length &&
          forward[forwardIndex] !== undefined &&
          forward[forwardIndex] !== -1
        ) {
          const forwardX = forward[forwardIndex] ?? 0;
          const forwardY = forwardX - forwardK;
          const reverseX = n - x;

          if (forwardX >= reverseX) {
            return { x: forwardX, y: forwardY };
          }
        }
      }
    }
  }

  return null;
}
