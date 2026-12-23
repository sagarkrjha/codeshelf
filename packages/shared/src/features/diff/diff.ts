import { bisect, compactMyers, emitReplacement, type Budget, type DiffBuffers } from "./myers";


export type DiffLineType = "added" | "removed" | "unchanged";

export interface DiffLine {
  type: DiffLineType;
  text: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface DiffMetrics {
  added: number;
  removed: number;
  unchanged: number;
  total: number;
  changed: number;
  editDistance: number;
}

export interface DiffOptions {
  /**
   * Use compact-trace Myers when n + m is at most this value.
   */
  compactThreshold?: number;

  /**
   * Maximum approximate number of diagonal states explored.
   * If exceeded, the remaining region is emitted as removals
   * followed by additions. This fallback is not necessarily minimal.
   */
  maxWork?: number;
}

const DEFAULT_COMPACT_THRESHOLD = 128;
const DEFAULT_MAX_WORK = 10_000_000;

/**
 * Public entry point. Produces a line-level shortest edit script
 * unless the work budget triggers the documented fallback.
 */
export function myersDiff(
  oldLines: string[],
  newLines: string[],
  options: DiffOptions = {},
): DiffLine[] {
  const compactThreshold =
    options.compactThreshold ?? DEFAULT_COMPACT_THRESHOLD;
  const maxWork = options.maxWork ?? DEFAULT_MAX_WORK;

  if (
    !Number.isSafeInteger(compactThreshold) ||
    compactThreshold < 0
  ) {
    throw new RangeError("compactThreshold must be a non-negative integer");
  }

  if (!Number.isSafeInteger(maxWork) || maxWork < 0) {
    throw new RangeError("maxWork must be a non-negative integer");
  }

  // Empty input arrays are handled naturally by diffRange.
  const result: DiffLine[] = [];
  const budget: Budget = { work: 0, maxWork };

  const n = oldLines.length;
  const m = newLines.length;

  // 1. Integer Line Interning (String Comparison to Int32)
  const lineMap = new Map<string, number>();
  const aIds = new Int32Array(n);
  const bIds = new Int32Array(m);

  let nextId = 0;
  for (let i = 0; i < n; i++) {
    const line = oldLines[i] ?? "";
    let id = lineMap.get(line);
    if (id === undefined) {
      id = nextId++;
      lineMap.set(line, id);
    }
    aIds[i] = id;
  }

  for (let j = 0; j < m; j++) {
    const line = newLines[j] ?? "";
    let id = lineMap.get(line);
    if (id === undefined) {
      id = nextId++;
      lineMap.set(line, id);
    }
    bIds[j] = id;
  }

  // 3. Scratch Buffer Reuse in Bidirectional Bisect
  const maxTotal = n + m;
  const buffers: DiffBuffers = {
    forward: new Int32Array(2 * maxTotal + 3),
    reverse: new Int32Array(2 * maxTotal + 3),
  };

  diffRange(
    oldLines,
    aIds,
    0,
    n,
    newLines,
    bIds,
    0,
    m,
    result,
    budget,
    compactThreshold,
    buffers,
  );

  return result;
}

/**
 * Recursively diffs a pair of half-open ranges.
 * Common prefixes and suffixes are emitted without searching.
 */
function diffRange(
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
  threshold: number,
  buffers: DiffBuffers,
): void {
  // Emit common prefix using fast integer ID comparisons.
  while (a0 < a1 && b0 < b1 && aIds[a0] === bIds[b0]) {
    out.push({
      type: "unchanged",
      text: a[a0] ?? "",
      oldLineNumber: a0 + 1,
      newLineNumber: b0 + 1,
    });
    a0++;
    b0++;
  }

  // Collect common suffix for later, preserving output order.
  let suffix = 0;
  while (
    a0 < a1 &&
    b0 < b1 &&
    aIds[a1 - 1] === bIds[b1 - 1]
  ) {
    a1--;
    b1--;
    suffix++;
  }

  const n = a1 - a0;
  const m = b1 - b0;

  if (n === 0) {
    for (let j = b0; j < b1; j++) {
      out.push({
        type: "added",
        text: b[j] ?? "",
        newLineNumber: j + 1,
      });
    }
  } else if (m === 0) {
    for (let i = a0; i < a1; i++) {
      out.push({
        type: "removed",
        text: a[i] ?? "",
        oldLineNumber: i + 1,
      });
    }
  } else if (budget.work >= budget.maxWork) {
    // Explicit bounded-work fallback. It is valid as a transformation,
    // but may not be a shortest edit script.
    emitReplacement(a, a0, a1, b, b0, b1, out);
  } else if (n + m <= threshold) {
    compactMyers(a, aIds, a0, a1, b, bIds, b0, b1, out, budget);
  } else {
    const split = bisect(aIds, a0, a1, bIds, b0, b1, budget, buffers);

    if (
      split === null ||
      (split.x === 0 && split.y === 0) ||
      (split.x === n && split.y === m)
    ) {
      // Avoid non-progressing recursion. A bounded fallback is safer
      // than repeatedly recursing on the same ranges.
      emitReplacement(a, a0, a1, b, b0, b1, out);
    } else {
      const midA = a0 + split.x;
      const midB = b0 + split.y;

      diffRange(
        a, aIds, a0, midA,
        b, bIds, b0, midB,
        out, budget, threshold,
        buffers,
      );

      diffRange(
        a, aIds, midA, a1,
        b, bIds, midB, b1,
        out, budget, threshold,
        buffers,
      );
    }
  }

  // Append the previously trimmed common suffix in forward order.
  for (let i = 0; i < suffix; i++) {
    out.push({
      type: "unchanged",
      text: a[a1 + i] ?? "",
      oldLineNumber: a1 + i + 1,
      newLineNumber: b1 + i + 1,
    });
  }
}

/**
 * Computes a line-by-line diff between two text strings.
 */
export function computeLineDiff(
  oldText: string,
  newText: string,
  options?: DiffOptions,
): DiffLine[] {
  const oldLines = oldText.length === 0 ? [] : oldText.split("\n");
  const newLines = newText.length === 0 ? [] : newText.split("\n");
  return myersDiff(oldLines, newLines, options);
}

/**
 * Computes summary metrics for a diff line list.
 */
export function computeDiffMetrics(diff: DiffLine[]): DiffMetrics {
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  for (const line of diff) {
    if (line.type === "added") added++;
    else if (line.type === "removed") removed++;
    else unchanged++;
  }

  return {
    added,
    removed,
    unchanged,
    total: diff.length,
    changed: added + removed,
    editDistance: added + removed,
  };
}
