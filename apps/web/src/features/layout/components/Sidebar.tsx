import { useState, useMemo } from 'react';
import type { Snippet, AppUpdateInfo, SnippetFilter } from '@codeshelf/shared';
import {
  canonicalizeTechnology,
  normalizeTag,
} from '@codeshelf/shared';
import type { FacetSelection } from '../../search/index';
import type { ActivityTab } from '../hooks/useLayoutState';
import { SidebarSettingsTab } from './SidebarSettingsTab';
import { SidebarTagsTab } from './SidebarTagsTab';
import { SidebarSearchTab } from './SidebarSearchTab';
import { SidebarExplorerTab } from './SidebarExplorerTab';
import {
  Files,
  Search,
  Tag as TagIcon,
  Settings,
  Plus,
  Sparkles,
  PanelLeftClose,
} from 'lucide-react';

interface SidebarProps {
  isCollapsed: boolean;
  onCollapse: () => void;
  activeTab: ActivityTab;
  onTabChange: (tab: ActivityTab) => void;
  // Snippets & Navigation
  snippets: Snippet[];
  selectedFacet: FacetSelection;
  onSelectFacet: (facet: FacetSelection) => void;
  allCategories: string[];
  categorySubcategories: Record<string, string[]>;
  expandedCategories: Set<string>;
  onToggleCategory: (category: string) => void;
  allTechnologies: string[];
  allTags: string[];
  customCategories?: string[];
  customTags?: string[];
  onAddFolder?: (folderName: string) => void;
  onDeleteFolder?: (folderName: string) => void;
  onAddTag?: (tagName: string) => void;
  onDeleteTag?: (tagName: string) => void;
  // Search & List state
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: 'updated_desc' | 'created_desc' | 'title_asc';
  onSortChange: (sort: 'updated_desc' | 'created_desc' | 'title_asc') => void;
  semanticSearchEnabled: boolean;
  onToggleSemantic: () => void;
  activeModalFilterCount: number;
  onOpenFilterModal: () => void;
  modalFilter: SnippetFilter;
  onClearFacet: () => void;
  onClearFilterField: (field: keyof SnippetFilter) => void;
  onClearAllFilters: () => void;
  filteredSnippets: Snippet[];
  activeSnippetId?: string;
  onSelectSnippet: (id: string) => void;
  // Primary actions
  onNewSnippet: () => void;
  onImportMarkdown: () => void;
  onExportGitSync: () => void;
  onRestoreBackup: () => void;
  onExportBackup: () => void;
  onExportCompressedBackup?: () => void;
  appVersion: string;
  updateInfo: AppUpdateInfo | null;
  onOpenUpdates: () => void;
  onOpenGeminiKey: () => void;
  onOpenSettings?: () => void;
  hasGeminiKey?: boolean;
}

export function Sidebar({
  isCollapsed,
  onCollapse,
  activeTab,
  onTabChange,
  snippets,
  selectedFacet,
  onSelectFacet,
  allCategories,
  categorySubcategories,
  expandedCategories,
  onToggleCategory,
  allTechnologies,
  allTags,
  customCategories = [],
  customTags = [],
  onAddFolder,
  onDeleteFolder,
  onAddTag,
  onDeleteTag,
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
  semanticSearchEnabled,
  onToggleSemantic,
  activeModalFilterCount,
  onOpenFilterModal,
  modalFilter,
  onClearFacet,
  onClearFilterField,
  onClearAllFilters,
  filteredSnippets,
  activeSnippetId,
  onSelectSnippet,
  onNewSnippet,
  onImportMarkdown,
  onExportGitSync,
  onRestoreBackup,
  onExportBackup,
  onExportCompressedBackup,
  appVersion,
  updateInfo,
  onOpenUpdates,
  onOpenGeminiKey,
  onOpenSettings,
  hasGeminiKey,
}: SidebarProps) {
  // Subfolders expansion state (keyed by `${folder}::${sub}`)
  const [expandedSubfolders, setExpandedSubfolders] = useState<Set<string>>(() => new Set());
  const toggleSubfolder = (key: string) => {
    setExpandedSubfolders((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // Inline creation states for folders and tags
  const [isAddingFolder, setIsAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  // Derived counts for views
  const markdownDocsCount = useMemo(() => {
    return snippets.filter((s) => s.markdown || (s.codeBlocks && s.codeBlocks.length > 1)).length;
  }, [snippets]);

  const historyCount = useMemo(() => {
    return snippets.filter((s) => s.history && s.history.length > 0).length;
  }, [snippets]);

  // Combined tech and tag items without duplication (canonicalized and deduplicated)
  const combinedTechAndTags = useMemo(() => {
    const set = new Set<string>();
    const seenLower = new Set<string>();

    allTechnologies.forEach((t) => {
      if (t?.trim()) {
        const canonical = canonicalizeTechnology(t);
        const lower = canonical.toLowerCase();
        if (!seenLower.has(lower)) {
          seenLower.add(lower);
          set.add(canonical);
        }
      }
    });

    allTags.forEach((t) => {
      if (t?.trim()) {
        const normalized = normalizeTag(t);
        const lower = normalized.toLowerCase();
        if (!seenLower.has(lower)) {
          seenLower.add(lower);
          set.add(normalized);
        }
      }
    });

    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allTechnologies, allTags]);

  const handleCreateFolder = () => {
    const trimmed = newFolderName.trim();
    if (trimmed && onAddFolder) {
      onAddFolder(trimmed);
      setNewFolderName('');
      setIsAddingFolder(false);
    }
  };

  const handleCreateTag = () => {
    const trimmed = newTagName.trim().replace(/^#/, '');
    if (trimmed && onAddTag) {
      onAddTag(trimmed);
      setNewTagName('');
      setIsAddingTag(false);
    }
  };

  // Compute snippets visible in Explorer hierarchy (quick-filtered by search query, but not wiped out by selectedFacet)
  const treeSnippets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return snippets;
    return snippets.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.language.toLowerCase().includes(q) ||
        s.tags?.some((t) => t.toLowerCase().includes(q)) ||
        (s.description && s.description.toLowerCase().includes(q))
    );
  }, [snippets, searchQuery]);

  const hasActiveFilters = activeModalFilterCount > 0 || selectedFacet.type !== 'all';

  return (
    <div className="flex h-full shrink-0 select-none">
      {/* 1. VS Code Left Activity Bar Strip (48px) */}
      <aside className="w-12 min-w-12 bg-bg-tertiary border-r border-border-color flex flex-col justify-between items-center py-2 z-10">
        {/* Top Activity Bar Navigation Icons */}
        <div className="flex flex-col gap-1 w-full items-center">
          <button
            type="button"
            className={`w-10 h-10 flex items-center justify-center rounded-md cursor-pointer transition-colors relative ${
              activeTab === 'explorer' && !isCollapsed
                ? 'text-text-main bg-bg-secondary/60 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:bg-accent before:rounded-r'
                : 'text-text-muted hover:text-text-main hover:bg-bg-secondary/30'
            }`}
            onClick={() => {
              if (activeTab === 'explorer' && !isCollapsed) {
                onCollapse();
              } else {
                onTabChange('explorer');
              }
            }}
            title="Explorer (Snippets & Folders - Ctrl+Shift+E)"
          >
            <Files size={20} />
          </button>

          <button
            type="button"
            className={`w-10 h-10 flex items-center justify-center rounded-md cursor-pointer transition-colors relative ${
              activeTab === 'search' && !isCollapsed
                ? 'text-text-main bg-bg-secondary/60 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:bg-accent before:rounded-r'
                : 'text-text-muted hover:text-text-main hover:bg-bg-secondary/30'
            }`}
            onClick={() => {
              if (activeTab === 'search' && !isCollapsed) {
                onCollapse();
              } else {
                onTabChange('search');
              }
            }}
            title="Search & Filters (Ctrl+Shift+F)"
          >
            <Search size={20} />
          </button>

          <button
            type="button"
            className={`w-10 h-10 flex items-center justify-center rounded-md cursor-pointer transition-colors relative ${
              activeTab === 'tags' && !isCollapsed
                ? 'text-text-main bg-bg-secondary/60 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:bg-accent before:rounded-r'
                : 'text-text-muted hover:text-text-main hover:bg-bg-secondary/30'
            }`}
            onClick={() => {
              if (activeTab === 'tags' && !isCollapsed) {
                onCollapse();
              } else {
                onTabChange('tags');
              }
            }}
            title="Technologies & Tags"
          >
            <TagIcon size={20} />
          </button>
        </div>

        {/* Bottom Activity Bar Icons */}
        <div className="flex flex-col gap-1 w-full items-center">
          <button
            type="button"
            className={`w-10 h-10 flex items-center justify-center rounded-md cursor-pointer transition-colors relative ${
              hasGeminiKey ? 'text-emerald-400' : 'text-blue-400'
            } hover:bg-bg-secondary/40`}
            onClick={onOpenGeminiKey}
            title={hasGeminiKey ? 'Gemini AI configured (click to edit)' : 'Set Gemini AI Key'}
          >
            <Sparkles size={18} />
          </button>

          <button
            type="button"
            className={`w-10 h-10 flex items-center justify-center rounded-md cursor-pointer transition-colors relative ${
              activeTab === 'settings' && !isCollapsed
                ? 'text-text-main bg-bg-secondary/60 before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:bg-accent before:rounded-r'
                : 'text-text-muted hover:text-text-main hover:bg-bg-secondary/30'
            }`}
            onClick={() => {
              if (activeTab === 'settings' && !isCollapsed) {
                onCollapse();
              } else {
                onTabChange('settings');
              }
            }}
            title="Settings, Sync & Backup"
          >
            <Settings size={18} />
            {updateInfo?.hasUpdate && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent" />
            )}
          </button>
        </div>
      </aside>

      {/* 2. VS Code Primary Sidebar Panel (Collapsible, ~320px) */}
      <section
        className={`w-80 min-w-80 bg-bg-secondary border-r border-border-color flex flex-col transition-all duration-200 overflow-hidden ${
          isCollapsed ? 'w-0! min-w-0! p-0! border-r-0! opacity-0 pointer-events-none' : ''
        }`}
      >
        {/* Header Bar */}
        <div className="h-10 px-3 border-b border-border-color flex items-center justify-between shrink-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
            <span>
              {activeTab === 'explorer'
                ? 'Explorer'
                : activeTab === 'search'
                ? 'Search'
                : activeTab === 'tags'
                ? 'Technologies & Tags'
                : 'Settings & Storage'}
            </span>
          </div>

          <div className="flex items-center gap-1 text-text-muted">
            <button
              type="button"
              className="p-1 rounded hover:bg-bg-tertiary hover:text-text-main cursor-pointer transition-colors"
              onClick={onNewSnippet}
              title="New Snippet"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              className="p-1 rounded hover:bg-bg-tertiary hover:text-text-main cursor-pointer transition-colors"
              onClick={onCollapse}
              title="Close Sidebar (Ctrl+B)"
            >
              <PanelLeftClose size={16} />
            </button>
          </div>
        </div>

        {/* Tab 1: EXPLORER VIEW (Unified Folders & Snippets Tree) */}
        {activeTab === 'explorer' && (
          <SidebarExplorerTab
            snippets={snippets}
            filteredSnippets={filteredSnippets}
            treeSnippets={treeSnippets}
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            sortOption={sortOption}
            onSortChange={onSortChange}
            selectedFacet={selectedFacet}
            onSelectFacet={onSelectFacet}
            allCategories={allCategories}
            categorySubcategories={categorySubcategories}
            expandedCategories={expandedCategories}
            onToggleCategory={onToggleCategory}
            expandedSubfolders={expandedSubfolders}
            onToggleSubfolder={toggleSubfolder}
            customCategories={customCategories}
            onDeleteFolder={onDeleteFolder}
            isAddingFolder={isAddingFolder}
            onSetIsAddingFolder={setIsAddingFolder}
            newFolderName={newFolderName}
            onSetNewFolderName={setNewFolderName}
            onCreateFolder={handleCreateFolder}
            markdownDocsCount={markdownDocsCount}
            historyCount={historyCount}
            activeSnippetId={activeSnippetId}
            onSelectSnippet={onSelectSnippet}
          />
        )}

        {/* Tab 2: SEARCH & ADVANCED FILTERS VIEW */}
        {activeTab === 'search' && (
          <SidebarSearchTab
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            sortOption={sortOption}
            onSortChange={onSortChange}
            semanticSearchEnabled={semanticSearchEnabled}
            onToggleSemantic={onToggleSemantic}
            activeModalFilterCount={activeModalFilterCount}
            onOpenFilterModal={onOpenFilterModal}
            hasActiveFilters={hasActiveFilters}
            selectedFacet={selectedFacet}
            modalFilter={modalFilter}
            onClearFacet={onClearFacet}
            onClearFilterField={onClearFilterField}
            onClearAllFilters={onClearAllFilters}
            filteredSnippets={filteredSnippets}
            activeSnippetId={activeSnippetId}
            onSelectSnippet={onSelectSnippet}
          />
        )}

        {/* Tab 3: TAGS & TECHNOLOGIES VIEW */}
        {activeTab === 'tags' && (
          <SidebarTagsTab
            combinedTechAndTags={combinedTechAndTags}
            selectedFacet={selectedFacet}
            customTags={customTags}
            isAddingTag={isAddingTag}
            newTagName={newTagName}
            onSetIsAddingTag={setIsAddingTag}
            onSetNewTagName={setNewTagName}
            onCreateTag={handleCreateTag}
            onSelectFacet={onSelectFacet}
            onDeleteTag={onDeleteTag}
          />
        )}

        {/* Tab 4: SETTINGS, SYNC & BACKUP VIEW */}
        {activeTab === 'settings' && (
          <SidebarSettingsTab
            onImportMarkdown={onImportMarkdown}
            onExportGitSync={onExportGitSync}
            onRestoreBackup={onRestoreBackup}
            onExportBackup={onExportBackup}
            onExportCompressedBackup={onExportCompressedBackup}
            appVersion={appVersion}
            updateInfo={updateInfo}
            onOpenUpdates={onOpenUpdates}
            onOpenGeminiKey={onOpenGeminiKey}
            onOpenSettings={onOpenSettings}
            hasGeminiKey={hasGeminiKey}
          />
        )}
      </section>
    </div>
  );
}
