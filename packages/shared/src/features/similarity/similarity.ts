import type { Snippet } from '../../models/models';

/**
 * Extracts normalized keyword tokens from a string.
 */
export function extractTokens(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  return new Set(words);
}

/**
 * Computes Jaccard similarity coefficient between two token sets.
 */
export function jaccardSimilarity(setA: Set<string>, setB: Set<string>): number {
  if (setA.size === 0 && setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Computes a weighted similarity score between two snippets based on
 * domain (30%), language & technology (25%), tags (30%), and code tokens (15%).
 */
export function computeSnippetSimilarity(a: Snippet, b: Snippet): number {
  if (a.id === b.id) return 1.0;

  // Domain score
  let domainScore = 0;
  if (a.category && b.category && a.category === b.category) {
    domainScore = 1.0;
    if (a.subcategory && b.subcategory && a.subcategory === b.subcategory) {
      domainScore = 1.2;
    }
  }

  // Technology / Language score
  const techA = new Set([...(a.technology || []), a.language.toLowerCase()]);
  const techB = new Set([...(b.technology || []), b.language.toLowerCase()]);
  const techScore = jaccardSimilarity(techA, techB);

  // Tags score
  const tagsA = new Set(a.tags.map((t) => t.toLowerCase()));
  const tagsB = new Set(b.tags.map((t) => t.toLowerCase()));
  const tagScore = jaccardSimilarity(tagsA, tagsB);

  // Code & Title tokens score
  const tokensA = extractTokens(`${a.title} ${a.code.slice(0, 300)}`);
  const tokensB = extractTokens(`${b.title} ${b.code.slice(0, 300)}`);
  const tokenScore = jaccardSimilarity(tokensA, tokensB);

  return (
    domainScore * 0.3 +
    techScore * 0.25 +
    tagScore * 0.3 +
    tokenScore * 0.15
  );
}

/**
 * Finds top N related snippets for a given snippet.
 */
export function findRelatedSnippets(
  target: Snippet,
  allSnippets: Snippet[],
  limit = 3
): { snippet: Snippet; score: number }[] {
  return allSnippets
    .filter((s) => s.id !== target.id)
    .map((s) => ({
      snippet: s,
      score: computeSnippetSimilarity(target, s),
    }))
    .filter((item) => item.score > 0.05)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export interface RankedSnippetWithReasons {
  snippet: Snippet;
  score: number;
  matchReasons: string[];
}

/**
 * Ranks snippets using weighted lexical token matching and explains which fields matched.
 */
export function rankSnippetsWithReasons(
  query: string,
  snippets: Snippet[]
): RankedSnippetWithReasons[] {
  const queryTokens = extractTokens(query);
  if (queryTokens.size === 0) {
    return snippets.map((s) => ({ snippet: s, score: 0, matchReasons: [] }));
  }

  return snippets
    .map((snippet) => {
      const titleTokens = extractTokens(snippet.title);
      const problemTokens = extractTokens(snippet.problemStatement || '');
      const tagTokens = extractTokens(snippet.tags.join(' '));
      const descTokens = extractTokens(snippet.description || '');
      const codeTokens = extractTokens(snippet.code);
      const metaTokens = extractTokens(
        `${snippet.language} ${snippet.category || ''} ${(snippet.technology || []).join(' ')}`
      );

      let score = 0;
      const reasons = new Set<string>();
      for (const token of queryTokens) {
        if (titleTokens.has(token)) { score += 5.0; reasons.add('title'); }
        if (problemTokens.has(token)) { score += 4.5; reasons.add('problem'); }
        if (tagTokens.has(token)) { score += 4.0; reasons.add('tag'); }
        if (metaTokens.has(token)) { score += 3.0; reasons.add('metadata'); }
        if (descTokens.has(token)) { score += 2.0; reasons.add('description'); }
        if (codeTokens.has(token)) { score += 1.0; reasons.add('code'); }
      }

      return { snippet, score, matchReasons: Array.from(reasons) };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
}

/**
 * Ranks snippets by weighted lexical query relevance score.
 */
export function rankSnippetsByQuery(
  query: string,
  snippets: Snippet[]
): { snippet: Snippet; score: number }[] {
  return rankSnippetsWithReasons(query, snippets).map(({ snippet, score }) => ({
    snippet,
    score,
  }));
}

export interface DuplicateSnippetMatch {
  primaryId: string;
  duplicateId: string;
  similarity: number;
  codeSimilarity: number;
  titleSimilarity: number;
  exact: boolean;
}

/**
 * Detects exact (whitespace-normalized) and near-duplicate snippets using Jaccard token similarity.
 * Reports codeSimilarity and titleSimilarity separately; rejects invalid thresholds outside [0, 1].
 */
export function findDuplicateSnippets(
  snippets: Snippet[],
  threshold = 0.85
): DuplicateSnippetMatch[] {
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new RangeError(`Duplicate similarity threshold must be between 0 and 1 (got ${threshold}).`);
  }

  const normalized = snippets.map((s) => ({
    id: s.id,
    codeNorm: s.code.replace(/\s+/g, ' ').trim(),
    codeTokens: extractTokens(s.code),
    titleTokens: extractTokens(s.title),
  }));

  const matches: DuplicateSnippetMatch[] = [];
  for (let i = 0; i < normalized.length; i++) {
    const a = normalized[i]!;
    for (let j = i + 1; j < normalized.length; j++) {
      const b = normalized[j]!;
      const exact = a.codeNorm.length > 0 && a.codeNorm === b.codeNorm;
      const codeSimilarity = exact ? 1.0 : jaccardSimilarity(a.codeTokens, b.codeTokens);
      const titleSimilarity = jaccardSimilarity(a.titleTokens, b.titleTokens);
      const similarity = exact ? 1.0 : Math.max(codeSimilarity, codeSimilarity * 0.8 + titleSimilarity * 0.2);
      if (exact || similarity >= threshold) {
        matches.push({ primaryId: a.id, duplicateId: b.id, similarity, codeSimilarity, titleSimilarity, exact });
      }
    }
  }

  return matches.sort((a, b) => b.similarity - a.similarity);
}
