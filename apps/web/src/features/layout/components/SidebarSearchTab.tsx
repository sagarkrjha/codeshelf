import type { Snippet, SnippetFilter } from '@codeshelf/shared';
import type { FacetSelection } from '../../search/index';
import {
  Search,
  Sparkles,
  ArrowUpDown,
  SlidersHorizontal,
  Clock,
  X,
} from 'lucide-react';

export interface SidebarSearchTabProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: 'updated_desc' | 'created_desc' | 'title_asc';
  onSortChange: (sort: 'updated_desc' | 'created_desc' | 'title_asc') => void;
  semanticSearchEnabled: boolean;
  onToggleSemantic: () => void;
  activeModalFilterCount: number;
  onOpenFilterModal: () => void;
  hasActiveFilters: boolean;
  selectedFacet: FacetSelection;
  modalFilter: SnippetFilter;
  onClearFacet: () => void;
  onClearFilterField: (field: keyof SnippetFilter) => void;
  onClearAllFilters: () => void;
  filteredSnippets: Snippet[];
  activeSnippetId?: string;
  onSelectSnippet: (id: string) => void;
}

export function SidebarSearchTab({
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
  semanticSearchEnabled,
  onToggleSemantic,
  activeModalFilterCount,
  onOpenFilterModal,
  hasActiveFilters,
  selectedFacet,
  modalFilter,
  onClearFacet,
  onClearFilterField,
  onClearAllFilters,
  filteredSnippets,
  activeSnippetId,
  onSelectSnippet,
}: SidebarSearchTabProps) {
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Search Input & Options */}
      <div className="p-3 border-b border-border-color flex flex-col gap-2 shrink-0">
        <div className="relative">
          <input
            type="text"
            className="search-input pl-8 py-1.5 text-xs w-full"
            placeholder={
              semanticSearchEnabled
                ? 'Semantic search (intent/concept)...'
                : 'Search (e.g. lang:ts tag:auth)...'
            }
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            autoFocus
          />
          <Search
            size={14}
            className="absolute left-2.5 top-2.5 text-text-muted pointer-events-none"
          />
        </div>

        {/* Toggles: Sort, Semantic, Filter Modal */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-text-muted">
            <div className="flex items-center gap-1">
              <ArrowUpDown size={11} />
              <select
                value={sortOption}
                onChange={(e) => onSortChange(e.target.value as 'updated_desc' | 'created_desc' | 'title_asc')}
                disabled={semanticSearchEnabled}
                className="bg-transparent border-0 text-text-muted text-xs outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="updated_desc" className="bg-bg-secondary text-text-main">
                  Recently Updated
                </option>
                <option value="created_desc" className="bg-bg-secondary text-text-main">
                  Recently Created
                </option>
                <option value="title_asc" className="bg-bg-secondary text-text-main">
                  Title (A-Z)
                </option>
              </select>
            </div>

            <button
              type="button"
              className={`btn text-[0.7rem] py-0.5 px-1.5 ${
                semanticSearchEnabled
                  ? 'bg-purple-900/30 border-purple-500 text-purple-300'
                  : 'bg-transparent border-border-color text-text-muted'
              }`}
              onClick={onToggleSemantic}
              title="Toggle Semantic Intent Ranking"
            >
              <Sparkles size={11} /> Semantic
            </button>

            <button
              type="button"
              className={`btn text-[0.7rem] py-0.5 px-1.5 ${
                activeModalFilterCount > 0
                  ? 'bg-blue-900/30 border-blue-500 text-blue-300'
                  : 'bg-transparent border-border-color text-text-muted'
              }`}
              onClick={onOpenFilterModal}
              title="Open Filter Modal"
            >
              <SlidersHorizontal size={11} /> Filters{' '}
              {activeModalFilterCount > 0 && `(${activeModalFilterCount})`}
            </button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap gap-1 pt-1.5 border-t border-border-color items-center">
            {selectedFacet.type !== 'all' && (
              <span className="badge bg-blue-900/30 text-blue-300 border border-blue-500 inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px]">
                <span>
                  {selectedFacet.type === 'folder' || selectedFacet.type === 'domain'
                    ? 'Folder'
                    : selectedFacet.type === 'markdown' || selectedFacet.type === 'history'
                    ? 'View'
                    : selectedFacet.type}
                  : {selectedFacet.value}
                </span>
                <X
                  size={11}
                  className="cursor-pointer hover:text-white"
                  onClick={onClearFacet}
                />
              </span>
            )}

            {modalFilter.domain && (
              <span className="badge bg-purple-900/30 text-purple-300 border border-purple-500 inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px]">
                <span>
                  Category:{' '}
                  {Array.isArray(modalFilter.domain)
                    ? modalFilter.domain.join(', ')
                    : modalFilter.domain}
                </span>
                <X
                  size={11}
                  className="cursor-pointer hover:text-white"
                  onClick={() => onClearFilterField('domain')}
                />
              </span>
            )}

            {modalFilter.technology && (
              <span className="badge bg-emerald-900/30 text-emerald-300 border border-emerald-500 inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px]">
                <span>
                  Tech:{' '}
                  {Array.isArray(modalFilter.technology)
                    ? modalFilter.technology.join(', ')
                    : modalFilter.technology}
                </span>
                <X
                  size={11}
                  className="cursor-pointer hover:text-white"
                  onClick={() => onClearFilterField('technology')}
                />
              </span>
            )}

            <button
              type="button"
              className="bg-transparent border-0 text-accent cursor-pointer text-[0.7rem] ml-auto hover:underline"
              onClick={onClearAllFilters}
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Search Results List */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-1.5 bg-bg-primary/20 border-b border-border-color text-[11px] text-text-muted font-medium flex justify-between">
          <span>RESULTS ({filteredSnippets.length})</span>
        </div>
        {filteredSnippets.length === 0 ? (
          <div className="p-6 text-center text-text-muted text-xs">
            No matching snippets found.
          </div>
        ) : (
          filteredSnippets.map((item) => (
            <div
              key={item.id}
              className={`p-3 border-b border-border-color cursor-pointer transition-colors ${
                item.id === activeSnippetId
                  ? 'bg-bg-tertiary border-l-[3px] border-l-accent'
                  : 'border-l-[3px] border-l-transparent hover:bg-bg-secondary'
              }`}
              onClick={() => onSelectSnippet(item.id)}
            >
              <div className="text-xs font-semibold mb-1 text-text-main line-clamp-1">
                {item.title}
              </div>
              <div className="text-[11px] text-text-muted flex gap-2 items-center flex-wrap">
                <span className="badge text-[10px] px-1 py-0.2">{item.language}</span>
                {item.category && <span>{item.category}</span>}
                {item.complexity?.time && (
                  <span className="inline-flex items-center gap-0.5">
                    <Clock size={10} /> {item.complexity.time}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
