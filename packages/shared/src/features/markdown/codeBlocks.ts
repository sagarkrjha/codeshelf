export interface ExtractedCodeBlock {
  language: string;
  code: string;
  name?: string;
  startIndex: number;
  endIndex: number;
}

/**
 * Cleans a code snippet string by removing surrounding accidental fences
 * and stripping any leading markdown headings (like '## Implementation').
 */
export function cleanCodeContent(rawCode: string): string {
  if (!rawCode) return '';
  let cleaned = rawCode.trim();

  // Strip leading markdown headings like ## Implementation, ## Implementation 1, ## Solution, ### Code
  while (/^#{1,4}\s+.*?\b(?:Implementation|Solution|Code|Approach|Algorithm)\b[^\r\n]*(?:\r?\n|$)/i.test(cleaned)) {
    cleaned = cleaned.replace(/^#{1,4}\s+.*?\b(?:Implementation|Solution|Code|Approach|Algorithm)\b[^\r\n]*(?:\r?\n|$)/i, '').trim();
  }

  // Strip leading and trailing code fence delimiters if raw code was wrapped in ``` or ~~~
  cleaned = cleaned.replace(/^(`{3,}|~{3,})[^\r\n]*\r?\n/, '').replace(/\r?\n(`{3,}|~{3,})\s*$/, '').trim();

  // Strip leading markdown headings again in case they were inside outer code fences
  while (/^#{1,4}\s+.*?\b(?:Implementation|Solution|Code|Approach|Algorithm)\b[^\r\n]*(?:\r?\n|$)/i.test(cleaned)) {
    cleaned = cleaned.replace(/^#{1,4}\s+.*?\b(?:Implementation|Solution|Code|Approach|Algorithm)\b[^\r\n]*(?:\r?\n|$)/i, '').trim();
  }

  // If the entire content was simply a heading like '## Implementation' or '## Implementation 1', return empty string
  if (!cleaned || /^#{1,4}\s+.*?\b(?:Implementation|Solution|Code|Approach|Algorithm)\b[^\r\n]*$/i.test(cleaned)) {
    return '';
  }

  return cleaned;
}

/**
 * Infers a clean, descriptive heading for a code block by inspecting its first comment,
 * top-level declaration (function, class, type, interface, export, test suite, struct),
 * or semantic role, avoiding generic 'Block 1 (language)' placeholders.
 */
export function inferDescriptiveBlockTitle(
  code: string,
  _language = 'typescript',
  blockIndex = 0
): string {
  if (!code || !code.trim()) {
    return `Implementation Details`;
  }

  const lines = code.trim().split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // 1. Check for leading single-line or multi-line comment stating purpose or file
  for (const line of lines.slice(0, 3)) {
    const commentMatch = line.match(/^(?:\/\/|#|\/\*+)\s*([^/*\n\r]+?)(?:\*+\/)?$/);
    if (commentMatch && commentMatch[1]) {
      const commentText = commentMatch[1].trim();
      // Only treat as title if it's not a generic linter directive or pragma
      if (
        commentText.length > 2 &&
        commentText.length < 50 &&
        !/^(eslint|tslint|prettier|@ts-|#!\/|use strict|copyright)/i.test(commentText)
      ) {
        return commentText.replace(/^[-:=*#\s]+|[-:=*#\s]+$/g, '');
      }
    }
  }

  // 2. Check for test suite / test case: describe('...', ...) or test('...', ...)
  const testMatch = code.match(/\b(?:describe|test|it)\s*\(\s*['"`]([^'"`]+)['"`]/i);
  if (testMatch && testMatch[1]) {
    return `Tests: ${testMatch[1].trim()}`;
  }

  // 3. Check for exported or top-level class / struct / interface / enum / type
  const classMatch = code.match(/\b(?:export\s+)?(?:default\s+)?class\s+([A-Za-z0-9_]+)/);
  if (classMatch && classMatch[1]) {
    return `Class ${classMatch[1]}`;
  }

  const interfaceMatch = code.match(/\b(?:export\s+)?interface\s+([A-Za-z0-9_]+)/);
  if (interfaceMatch && interfaceMatch[1]) {
    return `Interface ${interfaceMatch[1]}`;
  }

  const typeMatch = code.match(/\b(?:export\s+)?type\s+([A-Za-z0-9_]+)\s*=/);
  if (typeMatch && typeMatch[1]) {
    return `Type Definition ${typeMatch[1]}`;
  }

  const structMatch = code.match(/\b(?:pub\s+)?struct\s+([A-Za-z0-9_]+)/);
  if (structMatch && structMatch[1]) {
    return `Struct ${structMatch[1]}`;
  }

  // 4. Check for React Hook / Component / function: function use... or const use... =
  const hookMatch = code.match(/\b(?:export\s+)?(?:function|const)\s+(use[A-Z0-9_][A-Za-z0-9_]*)/);
  if (hookMatch && hookMatch[1]) {
    return `Hook: ${hookMatch[1]}`;
  }

  const funcMatch = code.match(/\b(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)/);
  if (funcMatch && funcMatch[1]) {
    return `Function: ${funcMatch[1]}()`;
  }

  const constFnMatch = code.match(/\b(?:export\s+)?const\s+([A-Za-z0-9_]+)\s*=\s*(?:async\s*)?\(/);
  if (constFnMatch && constFnMatch[1]) {
    return `Function: ${constFnMatch[1]}()`;
  }

  // Python def / class
  const pyDefMatch = code.match(/\bdef\s+([A-Za-z0-9_]+)\s*\(/);
  if (pyDefMatch && pyDefMatch[1]) {
    return `Function: ${pyDefMatch[1]}()`;
  }
  const pyClassMatch = code.match(/\bclass\s+([A-Za-z0-9_]+)/);
  if (pyClassMatch && pyClassMatch[1]) {
    return `Class ${pyClassMatch[1]}`;
  }

  // 5. Semantic fallbacks based on index
  const roleNames = [
    'Core Implementation',
    'Supporting Utilities',
    'Execution & Test Suite',
    'Configuration & Usage',
  ];
  return roleNames[blockIndex] || `Component ${blockIndex + 1}`;
}


/**
 * Robust line-by-line parser for fenced code blocks in Markdown (CommonMark compliant).
 * Correctly extracts adjacent blocks, tildes (~~~), backticks (```), complex language
 * identifiers (c++, c#, etc.), and infers descriptive names from preceding headings/labels.
 */
export function parseFencedCodeBlocks(
  text: string,
  defaultLanguage = 'typescript'
): ExtractedCodeBlock[] {
  const blocks: ExtractedCodeBlock[] = [];
  if (!text) return blocks;

  // Split into lines while keeping track of character start indices
  const lines: string[] = [];
  const lineStarts: number[] = [];

  const lineRegex = /([^\r\n]*)(?:\r?\n|$)/g;
  let lineMatch: RegExpExecArray | null;
  while ((lineMatch = lineRegex.exec(text)) !== null) {
    if (lineMatch.index === text.length && lineMatch[0] === '') {
      break;
    }
    lineStarts.push(lineMatch.index);
    lines.push(lineMatch[1]!);
    if (lineRegex.lastIndex === lineMatch.index) {
      lineRegex.lastIndex++;
    }
  }

  let inBlock = false;
  let fenceChar = '';
  let fenceLength = 0;
  let blockLang = '';
  let blockInfoTitle = '';
  let blockStartIndex = 0;
  let blockStartLineIdx = 0;
  let codeLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;

    if (!inBlock) {
      // Check for opening fence: 0-3 spaces, 3+ backticks or tildes, info string
      const openMatch = line.match(/^[ \t]{0,3}(`{3,}|~{3,})(.*)$/);
      if (openMatch) {
        const fenceStr = openMatch[1]!;
        const rawInfo = (openMatch[2] || '').trim();
        fenceChar = fenceStr[0]!;
        fenceLength = fenceStr.length;

        // If fence is backticks, info string cannot contain backticks
        if (fenceChar === '`' && rawInfo.includes('`')) {
          continue;
        }

        // Extract language and optional title/name from info string
        // Examples: ```typescript title="QuickSort Implementation"
        //           ```python name=binary_search.py
        let cleanLang = defaultLanguage;
        blockInfoTitle = '';
        if (rawInfo) {
          const titleMatch = rawInfo.match(/(?:title|name|filename)=["']?([^"'\s]+)["']?/i);
          if (titleMatch && titleMatch[1]) {
            blockInfoTitle = titleMatch[1].trim();
          }
          const langWord = rawInfo.split(/\s+/)[0] || '';
          const parsedLang = langWord
            .replace(/^[^a-zA-Z0-9+#_.-]+|[^a-zA-Z0-9+#_.-]+$/g, '')
            .toLowerCase();
          cleanLang = parsedLang || defaultLanguage;
        }

        blockLang = cleanLang || defaultLanguage;
        blockStartIndex = lineStarts[i]!;
        blockStartLineIdx = i;
        codeLines = [];
        inBlock = true;
      }
    } else {

      // Check for closing fence: 0-3 spaces, >= fenceLength of fenceChar, optional whitespace, nothing else
      const closeRegex = new RegExp(`^[ \\t]{0,3}\\${fenceChar}{${fenceLength},}[ \\t]*$`);
      if (closeRegex.test(line)) {
        // Block closed
        const blockEndIndex = lineStarts[i]! + line.length;
        const rawCode = codeLines.join('\n');
        const cleaned = cleanCodeContent(rawCode);

        // Infer name: preceding heading > infoTitle > inferred descriptive title
        let inferredName = '';
        for (let j = blockStartLineIdx - 1; j >= 0 && j >= blockStartLineIdx - 5; j--) {
          const prevLine = lines[j]!.trim();
          if (!prevLine) continue;
          const hMatch = prevLine.match(/^#{1,4}\s+(.+)$/);
          if (hMatch && hMatch[1]) {
            inferredName = hMatch[1].trim();
            break;
          }
          if (!inferredName && prevLine.endsWith(':')) {
            inferredName = prevLine.slice(0, -1).trim();
            break;
          }
        }

        if (!inferredName && blockInfoTitle) {
          inferredName = blockInfoTitle;
        }

        // If no preceding heading or info title found, infer a proper descriptive heading from the code itself
        if (!inferredName) {
          inferredName = inferDescriptiveBlockTitle(cleaned, blockLang, blocks.length);
        }



        if (cleaned && !/^#{1,4}\s+(?:Implementation|Solution|Code|Approach|Algorithm)\s*$/i.test(cleaned)) {
          blocks.push({
            code: cleaned,
            language: blockLang,
            name: inferredName,
            startIndex: blockStartIndex,
            endIndex: blockEndIndex,
          });
        }

        inBlock = false;
      } else {
        codeLines.push(line);
      }
    }
  }

  // Handle unclosed fence at EOF
  if (inBlock) {
    const rawCode = codeLines.join('\n');
    const cleaned = cleanCodeContent(rawCode);
    if (cleaned && !/^#{1,4}\s+(?:Implementation|Solution|Code|Approach|Algorithm)\s*$/i.test(cleaned)) {
      let inferredName = '';
      for (let j = blockStartLineIdx - 1; j >= 0 && j >= blockStartLineIdx - 5; j--) {
        const prevLine = lines[j]!.trim();
        if (!prevLine) continue;
        const hMatch = prevLine.match(/^#{1,4}\s+(.+)$/);
        if (hMatch && hMatch[1]) {
          inferredName = hMatch[1].trim();
          break;
        }
        if (!inferredName && prevLine.endsWith(':')) {
          inferredName = prevLine.slice(0, -1).trim();
          break;
        }
      }

      if (!inferredName && blockInfoTitle) {
        inferredName = blockInfoTitle;
      }

      if (!inferredName) {
        inferredName = inferDescriptiveBlockTitle(cleaned, blockLang, blocks.length);
      }



      blocks.push({
        code: cleaned,
        language: blockLang,
        name: inferredName,
        startIndex: blockStartIndex,
        endIndex: text.length,
      });
    }
  }

  return blocks;
}


