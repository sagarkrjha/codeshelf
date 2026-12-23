export interface SnippetMetadataBarProps {
  category: string;
  subcategory: string;
  tags: string;
  allCategories: string[];
  categorySubcategories: Record<string, string[]>;
  onCategoryChange: (category: string) => void;
  onSubcategoryChange: (subcategory: string) => void;
  onTagsChange: (tags: string) => void;
}

export function SnippetMetadataBar({
  category,
  subcategory,
  tags,
  allCategories,
  categorySubcategories,
  onCategoryChange,
  onSubcategoryChange,
  onTagsChange,
}: SnippetMetadataBarProps) {
  return (
    <div className="px-3.5 py-1.5 border-b border-border-color bg-bg-secondary/70 flex items-center gap-3 text-xs shrink-0 flex-wrap">
      {/* Category */}
      <div className="flex items-center gap-1.5">
        <span className="text-text-muted font-medium">Category:</span>
        <select
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="search-input py-0.5 px-2 text-xs bg-bg-primary rounded border border-border-color text-text-main"
        >
          {allCategories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Subcategory */}
      <div className="flex items-center gap-1.5">
        <span className="text-text-muted font-medium">Subcategory:</span>
        <input
          type="text"
          list="md-subcategories-datalist"
          placeholder="e.g. Search, Hooks"
          value={subcategory}
          onChange={(e) => onSubcategoryChange(e.target.value)}
          className="search-input py-0.5 px-2 text-xs w-32 bg-bg-primary rounded border border-border-color text-text-main"
        />
        <datalist id="md-subcategories-datalist">
          {(categorySubcategories[category] || []).map((sub) => (
            <option key={sub} value={sub} />
          ))}
        </datalist>
      </div>

      {/* Tags */}
      <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
        <span className="text-text-muted font-medium">Tags:</span>
        <input
          type="text"
          placeholder="comma-separated tags (e.g. dsa, tree)"
          value={tags}
          onChange={(e) => onTagsChange(e.target.value)}
          className="search-input py-0.5 px-2 text-xs flex-1 bg-bg-primary rounded border border-border-color text-text-main"
        />
      </div>
    </div>
  );
}
