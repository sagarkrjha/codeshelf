import type { Snippet } from '@codeshelf/shared';
import type { FacetSelection } from '../../search/index';
import {
  Search,
  Plus,
  ChevronRight,
  ChevronDown,
  FileText,
  History,
  Layers,
  Folder,
  FolderOpen,
  FileCode,
  Trash2,
  Check,
  X,
} from 'lucide-react';

export interface SidebarExplorerTabProps {
  snippets: Snippet[];
  filteredSnippets: Snippet[];
  treeSnippets: Snippet[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: 'updated_desc' | 'created_desc' | 'title_asc';
  onSortChange: (sort: 'updated_desc' | 'created_desc' | 'title_asc') => void;
  selectedFacet: FacetSelection;
  onSelectFacet: (facet: FacetSelection) => void;
  allCategories: string[];
  categorySubcategories: Record<string, string[]>;
  expandedCategories: Set<string>;
  onToggleCategory: (category: string) => void;
  expandedSubfolders: Set<string>;
  onToggleSubfolder: (subKey: string) => void;
  customCategories: string[];
  onDeleteFolder?: (folderName: string) => void;
  isAddingFolder: boolean;
  onSetIsAddingFolder: (adding: boolean) => void;
  newFolderName: string;
  onSetNewFolderName: (name: string) => void;
  onCreateFolder: () => void;
  markdownDocsCount: number;
  historyCount: number;
  activeSnippetId?: string;
  onSelectSnippet: (id: string) => void;
}

export function SidebarExplorerTab({
  snippets,
  filteredSnippets,
  treeSnippets,
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
  selectedFacet,
  onSelectFacet,
  allCategories,
  categorySubcategories,
  expandedCategories,
  onToggleCategory,
  expandedSubfolders,
  onToggleSubfolder,
  customCategories,
  onDeleteFolder,
  isAddingFolder,
  onSetIsAddingFolder,
  newFolderName,
  onSetNewFolderName,
  onCreateFolder,
  markdownDocsCount,
  historyCount,
  activeSnippetId,
  onSelectSnippet,
}: SidebarExplorerTabProps) {
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Quick Search & Sort in Explorer */}
      <div className="p-2 border-b border-border-color bg-bg-primary/40 shrink-0 flex flex-col gap-1.5">
        <div className="relative">
          <input
            type="text"
            className="search-input pl-7 py-1 text-xs w-full"
            placeholder="Filter explorer snippets..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          <Search
            size={12}
            className="absolute left-2.5 top-2 text-text-muted pointer-events-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1.5 text-text-muted hover:text-text-main cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-text-muted px-0.5">
          <span className="text-[10px] uppercase tracking-wider font-semibold">
            {filteredSnippets.length} {filteredSnippets.length === 1 ? 'snippet' : 'snippets'}
          </span>
          <div className="flex items-center gap-1">
            <select
              value={sortOption}
              onChange={(e) => onSortChange(e.target.value as 'updated_desc' | 'created_desc' | 'title_asc')}
              className="bg-transparent border-0 text-text-muted text-[11px] outline-none cursor-pointer"
              title="Sort snippets"
            >
              <option value="updated_desc" className="bg-bg-secondary text-text-main">
                Recent
              </option>
              <option value="created_desc" className="bg-bg-secondary text-text-main">
                Created
              </option>
              <option value="title_asc" className="bg-bg-secondary text-text-main">
                Title
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Tree Section Header */}
      <div className="px-2.5 py-1.5 flex items-center justify-between text-[11px] font-semibold text-text-muted bg-bg-primary/20 border-b border-border-color shrink-0 select-none">
        <div className="flex items-center gap-1 uppercase tracking-wider">
          <span>Folders & Files</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="p-0.5 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary cursor-pointer"
            onClick={() => onSetIsAddingFolder(true)}
            title="New Folder"
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      {/* Inline folder creation */}
      {isAddingFolder && (
        <div className="flex items-center gap-1 p-1.5 bg-bg-primary/50 border-b border-border-color">
          <input
            type="text"
            autoFocus
            placeholder="New folder..."
            value={newFolderName}
            onChange={(e) => onSetNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onCreateFolder();
              if (e.key === 'Escape') {
                onSetIsAddingFolder(false);
                onSetNewFolderName('');
              }
            }}
            className="search-input py-0.5 px-1.5 text-xs flex-1 bg-bg-primary rounded border border-border-color text-text-main"
          />
          <button
            type="button"
            className="p-1 text-accent hover:bg-bg-tertiary cursor-pointer rounded"
            onClick={onCreateFolder}
          >
            <Check size={12} />
          </button>
          <button
            type="button"
            className="p-1 text-text-muted hover:bg-bg-tertiary cursor-pointer rounded"
            onClick={() => {
              onSetIsAddingFolder(false);
              onSetNewFolderName('');
            }}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Hierarchical Explorer Tree Container */}
      <div className="flex-1 overflow-y-auto p-1 flex flex-col gap-0.5 text-xs">
        {/* Quick Filters / Views */}
        <div
          className={`px-2 py-1 rounded cursor-pointer flex justify-between items-center transition-colors ${
            selectedFacet.type === 'all'
              ? 'bg-bg-tertiary text-text-main font-medium'
              : 'text-text-muted hover:bg-bg-tertiary hover:text-text-main'
          }`}
          onClick={() => onSelectFacet({ type: 'all', value: 'All' })}
        >
          <div className="flex items-center gap-1.5">
            <Layers size={13} />
            <span>All Snippets</span>
          </div>
          <span className="opacity-60 text-[0.7rem]">{snippets.length}</span>
        </div>

        <div
          className={`px-2 py-1 rounded cursor-pointer flex justify-between items-center transition-colors ${
            selectedFacet.type === 'markdown'
              ? 'bg-bg-tertiary text-text-main font-medium'
              : 'text-text-muted hover:bg-bg-tertiary hover:text-text-main'
          }`}
          onClick={() => onSelectFacet({ type: 'markdown', value: 'Markdown Documents' })}
        >
          <div className="flex items-center gap-1.5">
            <FileText size={13} />
            <span>Markdown Docs</span>
          </div>
          {markdownDocsCount > 0 && (
            <span className="opacity-60 text-[0.7rem]">{markdownDocsCount}</span>
          )}
        </div>

        <div
          className={`px-2 py-1 rounded cursor-pointer flex justify-between items-center transition-colors ${
            selectedFacet.type === 'history'
              ? 'bg-bg-tertiary text-text-main font-medium'
              : 'text-text-muted hover:bg-bg-tertiary hover:text-text-main'
          }`}
          onClick={() => onSelectFacet({ type: 'history', value: 'With Revisions' })}
        >
          <div className="flex items-center gap-1.5">
            <History size={13} />
            <span>With Revisions</span>
          </div>
          {historyCount > 0 && (
            <span className="opacity-60 text-[0.7rem]">{historyCount}</span>
          )}
        </div>

        <div className="h-px bg-border-color my-1 mx-1 opacity-60" />

        {/* Folders & Subfolders & Snippets Tree */}
        {allCategories.map((folder) => {
          const folderSnippets = treeSnippets.filter(
            (s) => s.category?.trim().toLowerCase() === folder.trim().toLowerCase()
          );
          const totalCount = snippets.filter(
            (s) => s.category?.trim().toLowerCase() === folder.trim().toLowerCase()
          ).length;
          const subfolders = categorySubcategories[folder] || [];
          const isExpanded = expandedCategories.has(folder);
          const isFolderActive =
            (selectedFacet.type === 'folder' || selectedFacet.type === 'domain') &&
            selectedFacet.value.trim().toLowerCase() === folder.trim().toLowerCase();
          const isCustom = customCategories.some(
            (c) => c.trim().toLowerCase() === folder.trim().toLowerCase()
          );

          // Direct snippets under folder that do NOT belong to any subfolder
          const directFolderSnippets = folderSnippets.filter((s) => !s.subcategory?.trim());

          return (
            <div key={folder} className="group/folder flex flex-col">
              {/* Folder Row */}
              <div
                className={`px-1.5 py-1 rounded cursor-pointer flex justify-between items-center transition-colors ${
                  isFolderActive
                    ? 'bg-bg-tertiary text-text-main font-medium'
                    : 'text-text-muted hover:bg-bg-tertiary hover:text-text-main'
                }`}
                onClick={() => {
                  onToggleCategory(folder);
                  onSelectFacet({ type: 'folder', value: folder });
                }}
              >
                <div className="flex items-center gap-1 overflow-hidden min-w-0">
                  <span
                    className="p-0.5 hover:text-text-main rounded"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleCategory(folder);
                    }}
                  >
                    {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                  </span>
                  {isExpanded ? (
                    <FolderOpen size={13} className="shrink-0 text-accent/80" />
                  ) : (
                    <Folder size={13} className="shrink-0" />
                  )}
                  <span className="truncate font-medium">{folder}</span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {totalCount > 0 && <span className="opacity-60 text-[0.7rem]">{totalCount}</span>}
                  {isCustom && onDeleteFolder && (
                    <button
                      type="button"
                      className="opacity-0 group-hover/folder:opacity-100 hover:text-red-400 p-0.5 rounded cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteFolder(folder);
                      }}
                      title={`Delete folder "${folder}"`}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>

              {/* Children when folder is expanded */}
              {isExpanded && (
                <div className="flex flex-col ml-3 pl-1.5 border-l border-border-color/50 my-0.5 gap-0.5">
                  {/* Subfolders */}
                  {subfolders.map((sub) => {
                    const subKey = `${folder}::${sub}`;
                    const isSubExpanded = expandedSubfolders.has(subKey);
                    const subSnippets = folderSnippets.filter(
                      (s) => s.subcategory?.trim().toLowerCase() === sub.trim().toLowerCase()
                    );
                    const subTotalCount = snippets.filter(
                      (s) =>
                        s.category?.trim().toLowerCase() === folder.trim().toLowerCase() &&
                        s.subcategory?.trim().toLowerCase() === sub.trim().toLowerCase()
                    ).length;
                    const isSubActive =
                      selectedFacet.type === 'subcategory' &&
                      selectedFacet.value.trim().toLowerCase() === sub.trim().toLowerCase() &&
                      selectedFacet.parentCategory?.trim().toLowerCase() === folder.trim().toLowerCase();

                    return (
                      <div key={sub} className="flex flex-col">
                        {/* Subfolder Row */}
                        <div
                          className={`px-1.5 py-0.5 rounded cursor-pointer flex justify-between items-center text-[11px] transition-colors ${
                            isSubActive
                              ? 'bg-bg-tertiary text-text-main font-medium'
                              : 'text-text-muted hover:bg-bg-tertiary hover:text-text-main'
                          }`}
                          onClick={() => {
                            onToggleSubfolder(subKey);
                            onSelectFacet({
                              type: 'subcategory',
                              value: sub,
                              parentCategory: folder,
                            });
                          }}
                        >
                          <div className="flex items-center gap-1 overflow-hidden min-w-0">
                            <span
                              className="p-0.5 hover:text-text-main rounded"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleSubfolder(subKey);
                              }}
                            >
                              {isSubExpanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                            </span>
                            {isSubExpanded ? (
                              <FolderOpen size={12} className="shrink-0 text-accent/70" />
                            ) : (
                              <Folder size={12} className="shrink-0" />
                            )}
                            <span className="truncate">{sub}</span>
                          </div>
                          {subTotalCount > 0 && (
                            <span className="opacity-60 text-[0.65rem] shrink-0">{subTotalCount}</span>
                          )}
                        </div>

                        {/* Snippets under Subfolder */}
                        {isSubExpanded && (
                          <div className="flex flex-col ml-3 pl-1.5 border-l border-border-color/40 my-0.5 gap-0.5">
                            {subSnippets.length === 0 ? (
                              <div className="text-[10px] text-text-muted italic px-2 py-0.5">
                                Empty subfolder
                              </div>
                            ) : (
                              subSnippets.map((item) => (
                                <div
                                  key={item.id}
                                  className={`px-2 py-1 rounded cursor-pointer flex items-center justify-between text-xs transition-colors ${
                                    item.id === activeSnippetId
                                      ? 'bg-bg-tertiary text-accent font-medium border-l-2 border-accent'
                                      : 'text-text-muted hover:bg-bg-tertiary hover:text-text-main'
                                  }`}
                                  onClick={() => onSelectSnippet(item.id)}
                                  title={item.title}
                                >
                                  <div className="flex items-center gap-1.5 overflow-hidden min-w-0">
                                    {item.markdown ? (
                                      <FileText size={12} className="shrink-0 text-accent/80" />
                                    ) : (
                                      <FileCode size={12} className="shrink-0 text-text-muted" />
                                    )}
                                    <span className="truncate">{item.title}</span>
                                  </div>
                                  <span className="text-[9px] px-1 py-0.2 rounded bg-bg-secondary text-text-muted shrink-0 uppercase">
                                    {item.language}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Direct Snippets under Folder (No Subcategory) */}
                  {directFolderSnippets.map((item) => (
                    <div
                      key={item.id}
                      className={`px-2 py-1 rounded cursor-pointer flex items-center justify-between text-xs transition-colors ${
                        item.id === activeSnippetId
                          ? 'bg-bg-tertiary text-accent font-medium border-l-2 border-accent'
                          : 'text-text-muted hover:bg-bg-tertiary hover:text-text-main'
                      }`}
                      onClick={() => onSelectSnippet(item.id)}
                      title={item.title}
                    >
                      <div className="flex items-center gap-1.5 overflow-hidden min-w-0">
                        {item.markdown ? (
                          <FileText size={12} className="shrink-0 text-accent/80" />
                        ) : (
                          <FileCode size={12} className="shrink-0 text-text-muted" />
                        )}
                        <span className="truncate">{item.title}</span>
                      </div>
                      <span className="text-[9px] px-1 py-0.2 rounded bg-bg-secondary text-text-muted shrink-0 uppercase">
                        {item.language}
                      </span>
                    </div>
                  ))}

                  {folderSnippets.length === 0 && subfolders.length === 0 && (
                    <div className="text-[10px] text-text-muted italic px-2 py-0.5">
                      Empty folder
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Uncategorized Snippets (No category assigned) */}
        {(() => {
          const uncategorizedSnippets = treeSnippets.filter(
            (s) =>
              !s.category?.trim() ||
              !allCategories.some(
                (c) => c.trim().toLowerCase() === s.category?.trim().toLowerCase()
              )
          );
          if (uncategorizedSnippets.length === 0) return null;

          const isUncategorizedExpanded = expandedCategories.has('__uncategorized__');

          return (
            <div className="flex flex-col mt-1">
              <div
                className="px-1.5 py-1 rounded cursor-pointer flex justify-between items-center text-text-muted hover:bg-bg-tertiary hover:text-text-main transition-colors"
                onClick={() => onToggleCategory('__uncategorized__')}
              >
                <div className="flex items-center gap-1 overflow-hidden min-w-0">
                  <span className="p-0.5 hover:text-text-main rounded">
                    {isUncategorizedExpanded ? (
                      <ChevronDown size={12} />
                    ) : (
                      <ChevronRight size={12} />
                    )}
                  </span>
                  {isUncategorizedExpanded ? (
                    <FolderOpen size={13} className="shrink-0 text-text-muted" />
                  ) : (
                    <Folder size={13} className="shrink-0 text-text-muted" />
                  )}
                  <span className="truncate italic">Uncategorized</span>
                </div>
                <span className="opacity-60 text-[0.7rem] shrink-0">
                  {uncategorizedSnippets.length}
                </span>
              </div>

              {isUncategorizedExpanded && (
                <div className="flex flex-col ml-3 pl-1.5 border-l border-border-color/50 my-0.5 gap-0.5">
                  {uncategorizedSnippets.map((item) => (
                    <div
                      key={item.id}
                      className={`px-2 py-1 rounded cursor-pointer flex items-center justify-between text-xs transition-colors ${
                        item.id === activeSnippetId
                          ? 'bg-bg-tertiary text-accent font-medium border-l-2 border-accent'
                          : 'text-text-muted hover:bg-bg-tertiary hover:text-text-main'
                      }`}
                      onClick={() => onSelectSnippet(item.id)}
                      title={item.title}
                    >
                      <div className="flex items-center gap-1.5 overflow-hidden min-w-0">
                        {item.markdown ? (
                          <FileText size={12} className="shrink-0 text-accent/80" />
                        ) : (
                          <FileCode size={12} className="shrink-0 text-text-muted" />
                        )}
                        <span className="truncate">{item.title}</span>
                      </div>
                      <span className="text-[9px] px-1 py-0.2 rounded bg-bg-secondary text-text-muted shrink-0 uppercase">
                        {item.language}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {allCategories.length === 0 && snippets.length === 0 && (
          <div className="text-text-muted text-xs italic p-4 text-center">
            No folders or snippets yet. Click + to create a folder or snippet.
          </div>
        )}
      </div>
    </div>
  );
}
