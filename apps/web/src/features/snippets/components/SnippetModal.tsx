import {
  getInitialMarkdownTemplate,
  getSnippetTemplateByType,
  updateMarkdownMetadata,
} from "./snippetMarkdownHelpers";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { Snippet, CreateSnippetInput } from '@codeshelf/shared';
import {
  validateCreateSnippetInput,
  autofillSnippetDetails,
  extractAllCategories,
  extractCategorySubcategories,
  serializeSnippetToMarkdown,
  parseMarkdownToSnippet,
  normalizeTags,
  normalizeTechnologies,
  canonicalizeLanguage,
} from '@codeshelf/shared';
import { SnippetEditorToolbar } from './SnippetEditorToolbar';
import { SnippetModalPreview } from './SnippetModalPreview';
import { SnippetMetadataBar } from './SnippetMetadataBar';
import { useMarkdownFormatting } from '../hooks/useMarkdownFormatting';
import { generateSnippetCommitNote, resolveGeminiConfig, runAiAutofillMarkdown } from '../hooks/useSnippetAiActions';
import { GeminiApiKeyModal } from '../../ai';
import {
  Wand2,
  Sparkles,
  Check,
  X,
  FileText,
} from 'lucide-react';

interface SnippetModalProps {
  isOpen: boolean;
  snippet?: Snippet | null;
  snippets?: Snippet[];
  initialCategory?: string;
  onClose: () => void;
  onSave: (input: CreateSnippetInput & { changeSummary?: string }) => void;
}

export function SnippetModal({
  isOpen,
  snippet,
  snippets = [],
  initialCategory,
  onClose,
  onSave,
}: SnippetModalProps) {
  // Markdown view layout: 'edit' | 'split' | 'preview'
  const [markdownView, setMarkdownView] = useState<'edit' | 'split' | 'preview'>('split');

  // Full Markdown document content
  const [markdown, setMarkdown] = useState<string>('');

  const defaultFolder = initialCategory || 'General';

  // Quick frontmatter sync states
  const [category, setCategory] = useState<string>(defaultFolder);
  const [subcategory, setSubcategory] = useState('');
  const [tags, setTags] = useState('');
  const [changeSummary, setChangeSummary] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isAiCommitLoading, setIsAiCommitLoading] = useState(false);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevIsOpenRef = useRef(false);
  const prevSnippetIdRef = useRef<string | null>(null);

  const allCategories = useMemo(() => extractAllCategories(snippets), [snippets]);
  const categorySubcategories = useMemo(() => extractCategorySubcategories(snippets), [snippets]);

  // Synchronize ONLY when modal opens or active snippet target ID changes.
  // This prevents user typing or background re-renders from blowing away editor state and resetting caret position.
  useEffect(() => {
    const isOpening = isOpen && !prevIsOpenRef.current;
    const isSnippetSwitched = (snippet?.id ?? null) !== prevSnippetIdRef.current;

    if (isOpening || isSnippetSwitched) {
      if (snippet) {
        const fullMd = snippet.markdown || serializeSnippetToMarkdown(snippet);
        setMarkdown(fullMd);
        setCategory(snippet.category || defaultFolder);
        setSubcategory(snippet.subcategory || '');
        setTags(snippet.tags.join(', '));
      } else {
        const defaultMd = getInitialMarkdownTemplate(defaultFolder);
        setMarkdown(defaultMd);
        setCategory(defaultFolder);
        setSubcategory('');
        setTags('');
      }
      setErrorMsg('');
      setNoticeMsg('');
      setChangeSummary('');
      setMarkdownView('split');
    }

    prevIsOpenRef.current = isOpen;
    prevSnippetIdRef.current = snippet?.id ?? null;
  }, [snippet?.id, isOpen, defaultFolder]);

  // Parsed metadata from current markdown content
  const parsedFromMarkdown = useMemo(() => {
    try {
      return parseMarkdownToSnippet(markdown);
    } catch {
      return null;
    }
  }, [markdown]);

  // Body content for preview (strips frontmatter for clean Notion-like document view)
  const previewBody = useMemo(() => {
    return markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  }, [markdown]);

  const { insertFormatting, insertLinePrefix, handleEditorKeyDown } = useMarkdownFormatting({
    markdown,
    setMarkdown,
    textareaRef,
  });

  // Insert template helpers
  const handleInsertTemplate = (type: 'react' | 'backend' | 'algorithm') => {
    const tpl = getSnippetTemplateByType(type);

    if (markdown.trim() && markdown.trim() !== getInitialMarkdownTemplate().trim()) {
      if (!window.confirm(`Replace current document with the ${type} template?`)) {
        return;
      }
    }

    setMarkdown(tpl);
    setNoticeMsg(`Inserted ${type} template! ✨`);
    setTimeout(() => setNoticeMsg(''), 2500);
  };

  // Fast local heuristic auto-fill (offline)
  const handleAutofillMarkdown = () => {
    const parsed = parseMarkdownToSnippet(markdown);
    if (!parsed.code.trim()) {
      setErrorMsg('Please include a code block (```language ... ```) in your markdown document.');
      return;
    }
    setErrorMsg('');

    const filled = autofillSnippetDetails(parsed.code, {
      title: parsed.title !== 'Snippet' ? parsed.title : undefined,
      language: parsed.language || 'typescript',
      category: parsed.category,
      subcategory: parsed.subcategory,
    });

    const currentTitle = parsed.title !== 'Snippet' ? parsed.title : filled.title || 'Snippet';
    const currentCategory = parsed.category || filled.category || 'Algorithms';
    const currentSubcategory = parsed.subcategory || filled.subcategory || '';
    const currentTags = parsed.tags.length > 0 ? parsed.tags : filled.tags;
    const currentTech = parsed.technology || filled.technology;
    const currentUsage = parsed.usage || filled.usage;
    const currentComplexity = parsed.complexity || filled.complexity;

    const updated: Snippet = {
      id: snippet?.id || 'temp',
      title: currentTitle,
      language: filled.language || parsed.language || 'typescript',
      code: parsed.code,
      codeBlocks: parsed.codeBlocks,
      description: parsed.description || filled.description,
      category: currentCategory,
      subcategory: currentSubcategory || undefined,
      tags: currentTags,
      technology: currentTech,
      usage: currentUsage,
      complexity: currentComplexity,
      version: snippet?.version || 1,
      createdAt: snippet?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setMarkdown(serializeSnippetToMarkdown({ ...updated, markdown: undefined }));
    setNoticeMsg('Analyzed and auto-filled Markdown details with local heuristics! ✨');
    setTimeout(() => setNoticeMsg(''), 3000);
  };

  // Gemini AI Autofill from Code
  // Gemini AI Autofill Markdown
  const handleAiAutofillMarkdown = async () => {
    const gemini = await resolveGeminiConfig();
    if (!gemini) {
      setShowApiKeyModal(true);
      return;
    }

    setErrorMsg('');
    setIsAiLoading(true);
    try {
      const nextMarkdown = await runAiAutofillMarkdown(markdown, snippet, gemini);
      setMarkdown(nextMarkdown);
      setNoticeMsg('✨ Snippet successfully enriched with AI analysis!');
      setTimeout(() => setNoticeMsg(''), 3500);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gemini AI autofill failed.');
    } finally {
      setIsAiLoading(false);
    }
  };

  // Gemini AI Commit Note Generator
  const handleAiGenerateCommit = async () => {
    const gemini = await resolveGeminiConfig();
    if (!gemini) {
      setShowApiKeyModal(true);
      return;
    }

    setIsAiCommitLoading(true);
    try {
      const note = await generateSnippetCommitNote(markdown, snippet, gemini);
      setChangeSummary(note);
      setNoticeMsg('Generated commit note with Gemini AI! ✨');
      setTimeout(() => setNoticeMsg(''), 2500);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate commit note with Gemini AI.');
    } finally {
      setIsAiCommitLoading(false);
    }
  };

  // Submit and save snippet
  const handleSubmit = (e: React.FormEvent) => {

    e.preventDefault();
    setErrorMsg('');

    const parsed = parseMarkdownToSnippet(markdown);

    if (!parsed.title || parsed.title.trim() === '') {
      setErrorMsg('Please include a title in your Markdown document (e.g. # Quick Sort Algorithm).');
      return;
    }

    if (!parsed.code || parsed.code.trim() === '') {
      setErrorMsg('Please include at least one code block in your Markdown (e.g. ```typescript ... ```).');
      return;
    }

    const formTags = tags
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);

    const resolvedTags = normalizeTags(
      parsed.tags && parsed.tags.length > 0
        ? parsed.tags
        : (formTags.length > 0 ? formTags : (snippet?.tags || []))
    );

    const normalizedLang = canonicalizeLanguage(parsed.language || 'typescript');
    const rawTech = parsed.technology || snippet?.technology || [normalizedLang];
    const normalizedTech = normalizeTechnologies(rawTech);

    const input: CreateSnippetInput = {
      title: parsed.title.trim(),
      language: normalizedLang,
      code: parsed.code,
      description: parsed.description || undefined,
      category: parsed.category || category || defaultFolder,
      subcategory: parsed.subcategory || subcategory || undefined,
      tags: resolvedTags,
      technology: normalizedTech,
      usage: parsed.usage || snippet?.usage,
      complexity: parsed.complexity,
      markdown: markdown,
      codeBlocks: parsed.codeBlocks,
    };

    const validation = validateCreateSnippetInput(input);
    if (!validation.valid) {
      setErrorMsg(validation.errors.join(' | '));
      return;
    }

    onSave({
      ...input,
      changeSummary: changeSummary.trim() || undefined,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 backdrop-blur-[3px] p-2 sm:p-4">
        <div className="bg-bg-secondary border border-border-color rounded-xl w-[96vw] max-w-5xl h-[88vh] flex flex-col shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-5 py-3 border-b border-border-color flex justify-between items-center bg-bg-secondary shrink-0">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-semibold text-text-main flex items-center gap-2">
                <FileText size={18} className="text-accent" />
                <span>{snippet ? 'Edit Snippet' : 'New Snippet'}</span>
              </h2>
              <span className="text-[11px] text-text-muted bg-bg-primary px-2 py-0.5 rounded border border-border-color font-mono">
                Markdown Editor
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Auto-fill Button */}
              <button
                type="button"
                className="btn text-xs py-1 px-2.5 text-text-muted hover:text-text-main border-border-color inline-flex items-center gap-1.5"
                onClick={handleAutofillMarkdown}
                title="Auto-fill snippet details from local offline heuristics"
              >
                <Wand2 size={13} />
                <span>Auto-fill</span>
              </button>

              {/* Gemini AI Autofill */}
              <button
                type="button"
                className="btn text-xs py-1 px-2.5 text-blue-400 hover:text-blue-300 border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer"
                onClick={handleAiAutofillMarkdown}
                disabled={isAiLoading}
                title="Auto-fill rich title, description, tags, and complexity using Gemini AI"
              >
                <Sparkles size={13} className={isAiLoading ? 'animate-spin text-blue-400' : 'text-blue-400'} />
                <span>{isAiLoading ? 'AI Thinking...' : 'AI Autofill'}</span>
              </button>

              <button
                onClick={onClose}

                className="bg-transparent border-0 text-text-muted hover:text-text-main cursor-pointer p-1 rounded transition-colors ml-1"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Notice & Error Alerts */}
          {noticeMsg && (
            <div className="bg-emerald-500/15 border-b border-emerald-500/30 text-emerald-300 px-4 py-2 text-xs flex items-center gap-2 shrink-0">
              <Check size={14} className="text-emerald-400 shrink-0" />
              <span>{noticeMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="bg-red-500/20 border-b border-red-500/40 text-red-300 px-4 py-2 text-xs flex items-center gap-2 shrink-0">
              <X size={14} className="text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Main Markdown Editor Area */}
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden min-h-0">
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Notion-Style Formatting Toolbar */}
              <SnippetEditorToolbar
                markdownView={markdownView}
                onSetMarkdownView={setMarkdownView}
                insertLinePrefix={insertLinePrefix}
                insertFormatting={insertFormatting}
                onInsertTemplate={handleInsertTemplate}
              />

              {/* Metadata Quick Bar: Category, Subcategory, Tags */}
              <SnippetMetadataBar
                category={category}
                subcategory={subcategory}
                tags={tags}
                allCategories={allCategories}
                categorySubcategories={categorySubcategories}
                onCategoryChange={(newCat) => {
                  setCategory(newCat);
                  setMarkdown((prev) => updateMarkdownMetadata(prev, { category: newCat }));
                }}
                onSubcategoryChange={(newSub) => {
                  setSubcategory(newSub);
                  setMarkdown((prev) => updateMarkdownMetadata(prev, { subcategory: newSub }));
                }}
                onTagsChange={(newTags) => {
                  setTags(newTags);
                  const tagList = newTags
                    .split(',')
                    .map((t) => t.trim().replace(/^#/, ''))
                    .filter(Boolean);
                  setMarkdown((prev) => updateMarkdownMetadata(prev, { tags: tagList }));
                }}
              />

              {/* Editor / Preview Panes */}
              <div className="flex-1 flex overflow-hidden">
                {/* Editor textarea */}
                {(markdownView === 'edit' || markdownView === 'split') && (
                  <div className="flex-1 flex flex-col overflow-hidden bg-code-bg">
                    <textarea
                      ref={textareaRef}
                      value={markdown}
                      onChange={(e) => setMarkdown(e.target.value)}
                      onKeyDown={handleEditorKeyDown}
                      placeholder="# Snippet Title&#10;&#10;Write markdown documentation, notes, and code blocks here...&#10;&#10;```typescript&#10;function solution() {}&#10;```"
                      className="flex-1 w-full p-4 font-mono text-xs sm:text-sm leading-relaxed text-text-main bg-transparent resize-none outline-none overflow-y-auto selection:bg-accent/30 caret-accent"
                      spellCheck={false}
                    />
                  </div>
                )}

                {/* Live Rendered Markdown Preview (Notion Document Style) */}
                {(markdownView === 'preview' || markdownView === 'split') && (
                  <SnippetModalPreview
                    markdownView={markdownView}
                    parsedFromMarkdown={parsedFromMarkdown}
                    previewBody={previewBody}
                  />
                )}
              </div>
            </div>

            {/* Footer Controls */}
            <div className="px-5 py-3 border-t border-border-color bg-bg-secondary flex justify-between items-center shrink-0">
              <div className="text-xs text-text-muted flex items-center gap-3">
                {snippet && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-text-muted">Revision Note:</span>
                    <input
                      type="text"
                      placeholder="e.g. feat: optimize search logic"
                      className="search-input py-0.5 px-2 text-xs w-56 font-mono text-[11px]"
                      value={changeSummary}
                      onChange={(e) => setChangeSummary(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn text-xs py-0.5 px-2 text-blue-400 hover:text-blue-300 border-blue-500/25 bg-blue-500/10 hover:bg-blue-500/20 flex items-center gap-1 font-medium transition-colors cursor-pointer"
                      onClick={handleAiGenerateCommit}
                      disabled={isAiCommitLoading}
                      title="Generate commit note using Gemini AI"
                    >
                      <Sparkles size={11} className={isAiCommitLoading ? 'animate-spin text-blue-400' : 'text-blue-400'} />
                      <span>{isAiCommitLoading ? 'Generating...' : 'AI Commit'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button type="button" className="btn text-xs py-1.5 px-3" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary text-xs py-1.5 px-4 font-semibold">
                  {snippet ? 'Update Snippet' : 'Save Snippet'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <GeminiApiKeyModal
        isOpen={showApiKeyModal}
        onClose={() => setShowApiKeyModal(false)}
      />
    </>
  );
}

