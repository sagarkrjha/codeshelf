import { normalizeTechnologies } from "../taxonomy/canonical";
import type {
  AiAutofillComplexity,
  AiAutofillExplanation,
  AiAutofillResult,
} from "./autofill";
import { AUTOFILL_CATEGORIES } from "./autofill";

export function cleanJsonResponse(value: string): string {
  let cleaned = value.trim();

  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "");
    cleaned = cleaned.replace(/\s*```$/i, "");
  }

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  return cleaned.trim();
}

function normalizeString(
  value: unknown,
  fallback = ""
): string {
  if (typeof value !== "string") {
    return fallback;
  }

  return value.trim() || fallback;
}

function normalizeStringArray(
  value: unknown,
  maxItems = 10
): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const result: string[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    if (typeof item !== "string") {
      continue;
    }

    const normalized = item.trim();

    if (!normalized) {
      continue;
    }

    const key = normalized.toLowerCase();

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(normalized);

    if (result.length >= maxItems) {
      break;
    }
  }

  return result;
}

/**
 * Normalize technical tags.
 *
 * Example:
 * "Linear Search" -> "linear-search"
 * "ARRAY_SEARCH" -> "array-search"
 */
function normalizeMetadataTag(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-")
    .replace(/[^a-z0-9+#.-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeTags(value: unknown): string[] {
  const raw = normalizeStringArray(value, 8);

  const result: string[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    const normalized = normalizeMetadataTag(item);

    if (!normalized || seen.has(normalized)) {
      continue;
    }

    seen.add(normalized);
    result.push(normalized);

    if (result.length >= 6) {
      break;
    }
  }

  return result;
}

/**
 * Match the category against the allowed list (case-insensitive) so the
 * canonical casing is stored. Unknown values are kept as-is; empty falls
 * back to "Utilities".
 */
function normalizeCategory(value: unknown): string {
  const raw = normalizeString(value);
  const match = AUTOFILL_CATEGORIES.find(
    (c) => c.toLowerCase() === raw.toLowerCase()
  );

  return match ?? (raw || "Utilities");
}

function toCamelCase(str: string): string {
  const cleaned = str.trim().replace(/[^a-zA-Z0-9\s_-]/g, "");
  if (!cleaned) return "";
  const camel = cleaned
    .replace(/[-_\s]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ""))
    .replace(/^[A-Z]/, (c) => c.toLowerCase());
  return camel;
}

/**
 * Usage is deliberately stricter than normal tags.
 *
 * Usage should represent searchable metadata tags such as:
 *
 * ["search", "optimization", "arrays", "algorithms"]
 *
 * and never sentences:
 *
 * ["Used when searching through arrays..."]
 */
export function normalizeUsage(value: unknown): string[] {
  const raw = normalizeStringArray(value, 6);

  const result: string[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    const trimmed = item.trim();
    // Reject sentence-like strings: punctuation, long strings, or many words
    if (/[.!?]/.test(trimmed)) {
      continue;
    }
    const words = trimmed.split(/\s+/).filter(Boolean);
    if (words.length > 3) {
      continue;
    }

    const normalized = normalizeMetadataTag(trimmed);

    if (!normalized) {
      continue;
    }

    const hyphenParts = normalized.split("-").filter(Boolean);
    if (normalized.length > 30 || hyphenParts.length > 3) {
      continue;
    }

    if (seen.has(normalized)) {
      continue;
    }

    seen.add(normalized);
    result.push(normalized);

    if (result.length >= 4) {
      break;
    }
  }

  return result;
}

/**
 * Convert the model's section array into the stored { headings, content }
 * shape. Objects already in the stored shape pass through unchanged, so this
 * also accepts previously saved metadata.
 */
function sectionsToStoredShape(value: unknown): unknown {
  if (!Array.isArray(value)) {
    return value;
  }

  const headings: string[] = [];
  const content: Record<string, string> = {};

  for (const section of value) {
    if (!section || typeof section !== "object") {
      continue;
    }

    const { heading, content: text } = section as {
      heading?: unknown;
      content?: unknown;
    };

    if (typeof heading !== "string" || typeof text !== "string") {
      continue;
    }

    headings.push(heading);
    content[heading] = text;
  }

  return { headings, content };
}

/**
 * Validate the explanation. Accepts either the model's section array
 * ([{ heading, content }]) or the stored { headings, content } object.
 * Returns undefined unless there are exactly four unique headings with content.
 */
export function normalizeExplanation(
  rawValue: unknown
): AiAutofillExplanation | undefined {
  const value = sectionsToStoredShape(rawValue);

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  const explanation = value as {
    headings?: unknown;
    content?: unknown;
  };

  if (!Array.isArray(explanation.headings)) {
    return undefined;
  }

  if (
    !explanation.content ||
    typeof explanation.content !== "object" ||
    Array.isArray(explanation.content)
  ) {
    return undefined;
  }

  const rawHeadings = normalizeStringArray(explanation.headings, 8);
  const headings: string[] = [];
  const seenHeadings = new Set<string>();

  for (const h of rawHeadings) {
    const camel = toCamelCase(h);
    if (!camel) continue;
    const lower = camel.toLowerCase();
    if (!seenHeadings.has(lower)) {
      seenHeadings.add(lower);
      headings.push(camel);
      if (headings.length === 4) break;
    }
  }

  if (headings.length !== 4) {
    return undefined;
  }

  const rawContent = explanation.content as Record<string, unknown>;
  const contentMap = new Map<string, string>();
  for (const [k, v] of Object.entries(rawContent)) {
    const normalizedKey = toCamelCase(k).toLowerCase();
    const strVal = normalizeString(v);
    if (normalizedKey && strVal) {
      contentMap.set(normalizedKey, strVal);
    }
  }

  const content: Record<string, string> = {};

  for (const heading of headings) {
    const directMatch = normalizeString(rawContent[heading]);
    const matched = directMatch || contentMap.get(heading.toLowerCase());

    if (!matched) {
      return undefined;
    }

    content[heading] = matched;
  }

  return {
    headings,
    content,
  };
}

/**
 * Support metadata generated by older versions of the prompt.
 *
 * Old format:
 *
 * {
 *   "what": "...",
 *   "why": "...",
 *   "when": "...",
 *   "how": "..."
 * }
 */
export function migrateLegacyExplanation(
  value: unknown
): AiAutofillExplanation | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  const legacy = value as Record<string, unknown>;

  const what = normalizeString(legacy.what);
  const why = normalizeString(legacy.why);
  const when = normalizeString(legacy.when);
  const how = normalizeString(legacy.how);

  if (!what || !why || !when || !how) {
    return undefined;
  }

  return {
    headings: [
      "purpose",
      "rationale",
      "useCases",
      "implementation",
    ],
    content: {
      purpose: what,
      rationale: why,
      useCases: when,
      implementation: how,
    },
  };
}

export function normalizeComplexity(
  value: unknown
): AiAutofillComplexity | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  const complexity = value as Record<string, unknown>;

  const time = normalizeString(complexity.time);
  const space = normalizeString(complexity.space);

  if (!time && !space) {
    return undefined;
  }

  return {
    ...(time ? { time } : {}),
    ...(space ? { space } : {}),
  };
}

/**
 * Normalize the complete AI response.
 */
type ExplanationNormalizer = (value: unknown) => AiAutofillExplanation | undefined;

const EXPLANATION_NORMALIZERS: readonly ExplanationNormalizer[] = [
  normalizeExplanation,
  migrateLegacyExplanation,
];

function runFirstMatch<T>(
  value: unknown,
  handlers: readonly ((input: unknown) => T | undefined)[]
): T | undefined {
  for (const handler of handlers) {
    const result = handler(value);
    if (result !== undefined) return result;
  }
  return undefined;
}

export function normalizeAutofillResult(
  value: unknown
): AiAutofillResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("AI returned an invalid metadata object.");
  }

  const data = value as Record<string, unknown>;

  const title = normalizeString(
    data.title,
    "Code Snippet"
  );

  const description = normalizeString(
    data.description,
    "A reusable code implementation."
  );

  const category = normalizeCategory(data.category);

  const subcategory = normalizeString(data.subcategory);

  const tags = normalizeTags(data.tags);

  const rawTech = Array.isArray(data.technology)
    ? data.technology.map((t) => (typeof t === "string" ? t.trim() : "")).filter(Boolean)
    : [];
  // Use canonical technology normalization: canonicalizes each and eliminates duplicates
  const technology = normalizeTechnologies(rawTech).slice(0, 8);

  const usageDescription = normalizeString(data.usageDescription);

  const usage = normalizeUsage(data.usage);

  const explanation = runFirstMatch(data.explanation, EXPLANATION_NORMALIZERS);

  const complexity = normalizeComplexity(
    data.complexity
  );

  return {
    title,
    description,
    ...(usageDescription ? { usageDescription } : {}),
    ...(explanation ? { explanation } : {}),
    category,
    ...(subcategory ? { subcategory } : {}),
    tags,
    technology,
    usage,
    ...(complexity ? { complexity } : {}),
  };
}

/**
 * Parse Gemini's JSON response safely.
 */
export function parseAutofillResponse(
  responseText: string
): AiAutofillResult {
  const cleaned = cleanJsonResponse(responseText);

  if (!cleaned) {
    throw new Error("AI returned an empty response.");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(
      "AI returned invalid JSON metadata."
    );
  }

  return normalizeAutofillResult(parsed);
}

/**
 * A result is "complete" when the parts users see most are all present:
 * a valid four-section explanation, enough tags, and enough usage keywords.
 */