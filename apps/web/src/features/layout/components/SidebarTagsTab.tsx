import { Check, Plus, Tag as TagIcon, X } from 'lucide-react';
import { matchesTechnologyOrTag } from '@codeshelf/shared';
import type { FacetSelection } from '../../search/index';

export interface SidebarTagsTabProps {
  combinedTechAndTags: string[];
  selectedFacet: FacetSelection;
  customTags: string[];
  isAddingTag: boolean;
  newTagName: string;
  onSetIsAddingTag: (value: boolean) => void;
  onSetNewTagName: (value: string) => void;
  onCreateTag: () => void;
  onSelectFacet: (facet: FacetSelection) => void;
  onDeleteTag?: (tagName: string) => void;
}

export function SidebarTagsTab({
  combinedTechAndTags,
  selectedFacet,
  customTags,
  isAddingTag,
  newTagName,
  onSetIsAddingTag,
  onSetNewTagName,
  onCreateTag,
  onSelectFacet,
  onDeleteTag,
}: SidebarTagsTabProps) {
  return (
    <div className="flex-1 flex flex-col overflow-hidden p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs uppercase text-text-muted font-semibold tracking-wider flex items-center gap-1.5">
          <TagIcon size={13} />
          <span>Technologies & Tags</span>
        </span>
        <button
          type="button"
          className="p-1 rounded text-text-muted hover:text-text-main hover:bg-bg-tertiary cursor-pointer"
          onClick={() => onSetIsAddingTag(true)}
          title="Add New Tag"
        >
          <Plus size={14} />
        </button>
      </div>

      {isAddingTag && (
        <div className="flex items-center gap-1 mb-2.5">
          <input
            type="text"
            autoFocus
            placeholder="New tag..."
            value={newTagName}
            onChange={(e) => onSetNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onCreateTag();
              if (e.key === 'Escape') {
                onSetIsAddingTag(false);
                onSetNewTagName('');
              }
            }}
            className="search-input py-1 px-2 text-xs flex-1 bg-bg-primary rounded border border-border-color text-text-main"
          />
          <button
            type="button"
            className="p-1 text-accent hover:bg-bg-tertiary cursor-pointer"
            onClick={onCreateTag}
          >
            <Check size={13} />
          </button>
          <button
            type="button"
            className="p-1 text-text-muted hover:bg-bg-tertiary cursor-pointer"
            onClick={() => {
              onSetIsAddingTag(false);
              onSetNewTagName('');
            }}
          >
            <X size={13} />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {combinedTechAndTags.length === 0 ? (
          <div className="text-text-muted text-xs italic p-4 text-center">
            No tags or technologies yet. Click + to add one or tag snippets in the editor.
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {combinedTechAndTags.map((item) => {
              const isSelected =
                (selectedFacet.type === 'tag' || selectedFacet.type === 'tech') &&
                matchesTechnologyOrTag(selectedFacet.value, item);
              const isCustom = customTags.some((t) => matchesTechnologyOrTag(t, item));

              return (
                <span
                  key={item}
                  className={`badge cursor-pointer border text-xs px-2 py-0.5 rounded-md inline-flex items-center gap-1 transition-colors ${
                    isSelected
                      ? 'border-accent text-accent bg-accent/10 font-medium'
                      : 'border-border-color text-text-muted hover:border-text-muted hover:text-text-main'
                  }`}
                  onClick={() => {
                    if (isSelected) {
                      onSelectFacet({ type: 'all', value: 'All' });
                    } else {
                      onSelectFacet({ type: 'tag', value: item });
                    }
                  }}
                >
                  <span>#{item}</span>
                  {isSelected && (
                    <X
                      size={11}
                      className="cursor-pointer hover:text-accent"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectFacet({ type: 'all', value: 'All' });
                      }}
                    />
                  )}
                  {isCustom && onDeleteTag && !isSelected && (
                    <button
                      type="button"
                      className="hover:text-red-400 bg-transparent border-0 p-0 inline-flex items-center cursor-pointer text-text-muted ml-0.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTag(item);
                      }}
                      title={`Delete tag "${item}"`}
                    >
                      <X size={11} />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
