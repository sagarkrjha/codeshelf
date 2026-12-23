export function getInitialMarkdownTemplate(category = 'General', language = 'typescript'): string {
  return `---
category: "${category}"
tags: ["example"]
---

# New Snippet

Brief description, intuition, or usage notes...

## Implementation

\`\`\`${language}
function solution() {
  // Implementation code here
}
\`\`\`

## Complexity
- **Time**: O(1)
- **Space**: O(1)
`;
}

export function updateMarkdownMetadata(
  content: string,
  updates: {
    category?: string;
    subcategory?: string;
    tags?: string[];
    usage?: string[];
    technology?: string[];
    complexity?: { time?: string; space?: string };
  }
): string {
  const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!frontmatterMatch) {
    const lines = ['---'];
    if (updates.category) lines.push(`category: ${JSON.stringify(updates.category)}`);
    if (updates.subcategory) lines.push(`subcategory: ${JSON.stringify(updates.subcategory)}`);
    if (updates.tags && updates.tags.length > 0) {
      lines.push(`tags: [${updates.tags.map((t) => JSON.stringify(t)).join(', ')}]`);
    }
    if (updates.usage && updates.usage.length > 0) {
      lines.push(`usage: [${updates.usage.map((u) => JSON.stringify(u)).join(', ')}]`);
    }
    if (updates.technology && updates.technology.length > 0) {
      lines.push(`technology: [${updates.technology.map((t) => JSON.stringify(t)).join(', ')}]`);
    }
    if (updates.complexity?.time) lines.push(`complexity_time: ${JSON.stringify(updates.complexity.time)}`);
    if (updates.complexity?.space) lines.push(`complexity_space: ${JSON.stringify(updates.complexity.space)}`);
    lines.push('---', '');
    return `${lines.join('\n')}\n${content}`;
  }

  const rawFm = frontmatterMatch[1]!;
  const body = content.slice(frontmatterMatch[0].length);
  const fmLines = rawFm.split(/\r?\n/);
  const updatedLines: string[] = [];
  const handled = new Set<string>();

  for (const line of fmLines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) {
      updatedLines.push(line);
      continue;
    }
    const key = line.slice(0, colonIdx).trim();
    if (key === 'category' && updates.category !== undefined) {
      handled.add('category');
      updatedLines.push(`category: ${JSON.stringify(updates.category)}`);
    } else if (key === 'subcategory' && updates.subcategory !== undefined) {
      handled.add('subcategory');
      if (updates.subcategory.trim()) {
        updatedLines.push(`subcategory: ${JSON.stringify(updates.subcategory.trim())}`);
      }
    } else if (key === 'tags' && updates.tags !== undefined) {
      handled.add('tags');
      updatedLines.push(`tags: [${updates.tags.map((t) => JSON.stringify(t)).join(', ')}]`);
    } else if (key === 'usage' && updates.usage !== undefined) {
      handled.add('usage');
      if (updates.usage.length > 0) {
        updatedLines.push(`usage: [${updates.usage.map((u) => JSON.stringify(u)).join(', ')}]`);
      }
    } else if (key === 'technology' && updates.technology !== undefined) {
      handled.add('technology');
      if (updates.technology.length > 0) {
        updatedLines.push(`technology: [${updates.technology.map((t) => JSON.stringify(t)).join(', ')}]`);
      }
    } else if (key === 'complexity_time' && updates.complexity?.time !== undefined) {
      handled.add('complexity_time');
      updatedLines.push(`complexity_time: ${JSON.stringify(updates.complexity.time)}`);
    } else if (key === 'complexity_space' && updates.complexity?.space !== undefined) {
      handled.add('complexity_space');
      updatedLines.push(`complexity_space: ${JSON.stringify(updates.complexity.space)}`);
    } else {
      updatedLines.push(line);
    }
  }

  if (updates.category !== undefined && !handled.has('category')) {
    updatedLines.push(`category: ${JSON.stringify(updates.category)}`);
  }
  if (updates.subcategory !== undefined && !handled.has('subcategory') && updates.subcategory && updates.subcategory.trim()) {
    updatedLines.push(`subcategory: ${JSON.stringify(updates.subcategory.trim())}`);
  }
  if (updates.tags !== undefined && !handled.has('tags') && updates.tags.length > 0) {
    updatedLines.push(`tags: [${updates.tags.map((t) => JSON.stringify(t)).join(', ')}]`);
  }
  if (updates.usage !== undefined && !handled.has('usage') && updates.usage.length > 0) {
    updatedLines.push(`usage: [${updates.usage.map((u) => JSON.stringify(u)).join(', ')}]`);
  }
  if (updates.technology !== undefined && !handled.has('technology') && updates.technology.length > 0) {
    updatedLines.push(`technology: [${updates.technology.map((t) => JSON.stringify(t)).join(', ')}]`);
  }
  if (updates.complexity?.time && !handled.has('complexity_time')) {
    updatedLines.push(`complexity_time: ${JSON.stringify(updates.complexity.time)}`);
  }
  if (updates.complexity?.space && !handled.has('complexity_space')) {
    updatedLines.push(`complexity_space: ${JSON.stringify(updates.complexity.space)}`);
  }

  return `---\n${updatedLines.join('\n')}\n---\n${body}`;
}

export type SnippetTemplateType = 'react' | 'backend' | 'algorithm';

const SNIPPET_TEMPLATE_FACTORY: Record<SnippetTemplateType, () => string> = {
  react: () => `---
category: "React"
subcategory: "Hooks"
tags: ["react", "hook", "ui"]
---

# useExampleHook

Custom React hook documentation and usage instructions.

## Implementation

\`\`\`typescript
import { useState, useEffect } from 'react';

export function useExampleHook<T>(initialValue: T) {
  const [state, setState] = useState<T>(initialValue);
  return [state, setState] as const;
}
\`\`\`

## Usage
- Reusable across UI components
`,
  backend: () => `---
category: "Backend"
subcategory: "API"
tags: ["node", "express", "api"]
---

# API Route Handler

Handles HTTP requests with validation and structured JSON response.

## Implementation

\`\`\`typescript
import { Request, Response } from 'express';

export async function handleRequest(req: Request, res: Response) {
  try {
    const { id } = req.params;
    return res.status(200).json({ success: true, id });
  } catch (error) {
    return res.status(500).json({ error: 'Server error' });
  }
}
\`\`\`
`,
  algorithm: () => `# Snippet Title

Write your description, documentation, or intuition here...

\`\`\`typescript
// Code here
\`\`\`
`,
};

export function getSnippetTemplateByType(type: SnippetTemplateType): string {
  return SNIPPET_TEMPLATE_FACTORY[type]();
}
