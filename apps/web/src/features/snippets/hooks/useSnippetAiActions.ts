import {
  aiAutofillFromCode,
  aiGenerateCommitMessage,
  inferDescriptiveBlockTitle,
  parseMarkdownToSnippet,
  serializeSnippetToMarkdown,
  type Snippet,
} from '@codeshelf/shared';
import { getLocalConfig, getOrFetchGeminiApiKey } from '../../storage/storage';

export interface ResolvedGeminiConfig {
  apiKey: string;
  geminiModel?: string;
}

/**
 * Resolves the Gemini API key and model from local config or filesystem storage.
 */
export async function resolveGeminiConfig(): Promise<ResolvedGeminiConfig | null> {
  let config = getLocalConfig();
  let apiKey = config.geminiApiKey?.trim();
  if (!apiKey) {
    apiKey = (await getOrFetchGeminiApiKey())?.trim();
    config = getLocalConfig();
  }
  if (!apiKey) return null;
  return { apiKey, geminiModel: config.geminiModel };
}

/**
 * Calls Gemini AI to generate a conventional commit message for a snippet update.
 */
export async function generateSnippetCommitNote(
  markdown: string,
  snippet: Snippet | null | undefined,
  gemini: ResolvedGeminiConfig
): Promise<string> {
  const parsed = parseMarkdownToSnippet(markdown);
  if (!parsed.code.trim()) {
    throw new Error('Cannot generate commit note without code in the snippet.');
  }
  return aiGenerateCommitMessage({
    currentCode: parsed.code,
    previousCode: snippet?.code,
    language: parsed.language,
    title: parsed.title,
    apiKey: gemini.apiKey,
    model: gemini.geminiModel,
  });
}

/**
 * Calls Gemini AI to enrich a markdown snippet and returns the updated markdown document.
 */
export async function runAiAutofillMarkdown(
  markdown: string,
  snippet: Snippet | null | undefined,
  gemini: ResolvedGeminiConfig
): Promise<string> {
  const parsed = parseMarkdownToSnippet(markdown);
  if (!parsed.code.trim()) {
    throw new Error(
      'Please include a code block (```language ... ```) in your markdown document for AI analysis.'
    );
  }

  const codeForAi = parsed.codeBlocks && parsed.codeBlocks.length > 1 ? markdown : parsed.code;
  const aiResult = await aiAutofillFromCode({
    code: codeForAi,
    language: parsed.language || 'typescript',
    apiKey: gemini.apiKey,
    model: gemini.geminiModel,
    previousMetadata: snippet
      ? {
          title: snippet.title,
          category: snippet.category,
          subcategory: snippet.subcategory,
          tags: snippet.tags,
          technology: snippet.technology,
          usage: snippet.usage,
          complexity: snippet.complexity,
        }
      : undefined,
  });

  const formatHeading = (heading: string) =>
    heading
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (str) => str.toUpperCase())
      .trim();

  const explanationParts: string[] = [];
  const primarySummary = aiResult.description || parsed.description || '';
  if (primarySummary) explanationParts.push(primarySummary);

  if (aiResult.explanation) {
    const { headings, content } = aiResult.explanation;
    if (Array.isArray(headings) && content) {
      for (const heading of headings) {
        const body = content[heading];
        if (body) explanationParts.push(`### ${formatHeading(heading)}\n${body}`);
      }
    }
  }

  const usageSentence = aiResult.usageDescription?.trim();
  if (usageSentence) {
    explanationParts.push(`### Usage Description\n${usageSentence}`);
  }

  const updated: Snippet = {
    id: snippet?.id || 'temp',
    title: aiResult.title || parsed.title,
    language: parsed.language || 'typescript',
    code: parsed.code,
    codeBlocks: parsed.codeBlocks,
    description: explanationParts.join('\n\n'),
    category: aiResult.category || parsed.category || 'Algorithms',
    subcategory: aiResult.subcategory || parsed.subcategory,
    tags: aiResult.tags.length > 0 ? aiResult.tags : parsed.tags,
    technology: aiResult.technology.length > 0 ? aiResult.technology : parsed.technology,
    usage: aiResult.usage.length > 0 ? aiResult.usage : parsed.usage,
    complexity: aiResult.complexity || parsed.complexity,
    version: snippet?.version || 1,
    createdAt: snippet?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (parsed.codeBlocks && parsed.codeBlocks.length > 1 && aiResult.explanation?.content) {
    const fm = [
      '---',
      `title: ${JSON.stringify(updated.title)}`,
      `language: ${updated.language}`,
      `category: ${JSON.stringify(updated.category)}`,
      updated.subcategory ? `subcategory: ${JSON.stringify(updated.subcategory)}` : '',
      updated.tags.length > 0 ? `tags: [${updated.tags.map((t) => JSON.stringify(t)).join(', ')}]` : '',
      updated.technology && updated.technology.length > 0
        ? `technology: [${updated.technology.map((t) => JSON.stringify(t)).join(', ')}]`
        : '',
      updated.usage && updated.usage.length > 0
        ? `usage: [${updated.usage.map((u) => JSON.stringify(u)).join(', ')}]`
        : '',
      updated.complexity?.time ? `time: ${JSON.stringify(updated.complexity.time)}` : '',
      updated.complexity?.space ? `space: ${JSON.stringify(updated.complexity.space)}` : '',
      '---',
    ]
      .filter(Boolean)
      .join('\n');

    const articleLines: string[] = [fm, '', `# ${updated.title}`, ''];
    if (primarySummary) articleLines.push(primarySummary, '');

    const headings = aiResult.explanation.headings || [];
    const contentMap = aiResult.explanation.content;

    if (headings[0] && contentMap[headings[0]]) {
      articleLines.push(`### ${formatHeading(headings[0])}`, contentMap[headings[0]]!, '');
    }

    for (let i = 0; i < parsed.codeBlocks.length; i++) {
      const block = parsed.codeBlocks[i]!;
      const blockTitle = block.name || inferDescriptiveBlockTitle(block.code, block.language, i);
      articleLines.push(`### ${blockTitle}`, '');
      articleLines.push(`\`\`\`${block.language || updated.language}`);
      articleLines.push(block.code.trim());
      articleLines.push('```', '');

      if (i === 0 && headings[1] && contentMap[headings[1]]) {
        articleLines.push(`### ${formatHeading(headings[1])}`, contentMap[headings[1]]!, '');
      }
    }

    if (headings[2] && contentMap[headings[2]]) {
      articleLines.push(`### ${formatHeading(headings[2])}`, contentMap[headings[2]]!, '');
    }
    if (headings[3] && contentMap[headings[3]]) {
      articleLines.push(`### ${formatHeading(headings[3])}`, contentMap[headings[3]]!, '');
    }

    if (usageSentence) {
      articleLines.push('## Usage Description', usageSentence, '');
    } else if (updated.usage && updated.usage.length > 0) {
      articleLines.push('## Usage');
      for (const u of updated.usage) articleLines.push(`- ${u}`);
      articleLines.push('');
    }

    if (updated.complexity?.time || updated.complexity?.space) {
      articleLines.push('## Complexity');
      if (updated.complexity.time) articleLines.push(`- **Time**: ${updated.complexity.time}`);
      if (updated.complexity.space) articleLines.push(`- **Space**: ${updated.complexity.space}`);
      articleLines.push('');
    }

    return articleLines.join('\n');
  }

  return serializeSnippetToMarkdown({ ...updated, markdown: undefined });
}
