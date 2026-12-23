# Benchmarks

All measurements below were executed directly via `packages/shared/src/benchmark10k.ts`.

## Environment

- **Runtime**: `Node v26.15.1`
- **OS / Arch**: `linux x64`
- **CPU**: `Intel(R) Core(TM) i5-8350U CPU @ 1.70GHz`
- **Date**: `2026-12-23`

## Results

| Scale | `rankSnippetsByQuery` | `mergeSnippets` (+10% incoming) | `serialize+parse Markdown (100x)` |
|-------|----------------------|----------------------------------|----------------------------------|
| **1,000 snippets** | `p50=15.29ms` / `p95=31.76ms` / `heap=11.9MB` | `p50=11.53ms` / `p95=20.05ms` / `heap=12.0MB` | `p50=5.15ms` / `p95=14.04ms` / `heap=13.0MB` |
| **10,000 snippets** | `p50=122.82ms` / `p95=202.79ms` / `heap=39.6MB` | `p50=58.53ms` / `p95=89.07ms` / `heap=67.0MB` | `p50=6.02ms` / `p95=20.50ms` / `heap=59.3MB` |
| **50,000 snippets** | `p50=581.69ms` / `p95=694.39ms` / `heap=99.4MB` | `p50=314.86ms` / `p95=427.57ms` / `heap=198.2MB` | `p50=4.58ms` / `p95=23.68ms` / `heap=214.6MB` |

### Duplicate Detection (1,000-snippet slice)

- `findDuplicateSnippets (1000 snippets)`: `p50=160.01ms` / `p95=181.40ms` / `heap=17.1MB`

## Reproducing Locally

```bash
pnpm --filter @codeshelf/shared exec tsx src/benchmark10k.ts 1000
pnpm --filter @codeshelf/shared exec tsx src/benchmark10k.ts 10000
pnpm --filter @codeshelf/shared exec tsx src/benchmark10k.ts 50000
```

## Notes

- Results reflect single-machine Node.js execution and will vary by hardware, OS, and dataset shape.
- `findDuplicateSnippets` is $O(n^2)$ over token sets and is capped at a 1,000-snippet slice in the benchmark runner.
