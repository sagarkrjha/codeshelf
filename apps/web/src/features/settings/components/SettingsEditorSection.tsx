import type { CodeShelfConfig } from '@codeshelf/shared';
import { FONT_FAMILY_OPTIONS } from '../appearance';

export interface SettingsEditorSectionProps {
  config: CodeShelfConfig;
  currentFontSize: number;
  currentTabSize: number;
  currentWordWrap: boolean;
  updateConfig: (partial: Partial<CodeShelfConfig>) => void;
}

export function SettingsEditorSection({
  config,
  currentFontSize,
  currentTabSize,
  currentWordWrap,
  updateConfig,
}: SettingsEditorSectionProps) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-medium text-text-main">Code & UI Font Size</label>
          <span className="text-xs font-mono text-accent">{currentFontSize}px</span>
        </div>
        <input
          type="range"
          min={11}
          max={22}
          step={1}
          value={currentFontSize}
          onChange={(e) =>
            updateConfig({
              editor: { ...config.editor, fontSize: Number(e.target.value) },
            })
          }
          className="w-full accent-accent cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-text-muted mt-1">
          <span>11px (Compact)</span>
          <span>14px (Default)</span>
          <span>22px (Large)</span>
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-text-main block mb-1.5">
          Code Font Family
        </label>
        <select
          className="search-input w-full text-xs"
          value={config.editor?.fontFamily || FONT_FAMILY_OPTIONS[0]!.value}
          onChange={(e) =>
            updateConfig({
              editor: { ...config.editor, fontFamily: e.target.value },
            })
          }
        >
          {FONT_FAMILY_OPTIONS.map((f) => (
            <option key={f.label} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-medium text-text-main block mb-1.5">
            Tab Size
          </label>
          <div className="flex gap-1.5">
            {[2, 4, 8].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() =>
                  updateConfig({ editor: { ...config.editor, tabSize: size } })
                }
                className={`flex-1 py-1.5 rounded-md border text-xs font-mono cursor-pointer transition-colors ${
                  currentTabSize === size
                    ? 'border-accent bg-accent/15 text-accent font-semibold'
                    : 'border-border-color bg-bg-primary/50 text-text-muted hover:text-text-main'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-text-main block mb-1.5">
            Word Wrap
          </label>
          <button
            type="button"
            onClick={() =>
              updateConfig({
                editor: { ...config.editor, wordWrap: !currentWordWrap },
              })
            }
            className={`w-full py-1.5 px-3 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
              currentWordWrap
                ? 'border-accent bg-accent/15 text-accent'
                : 'border-border-color bg-bg-primary/50 text-text-muted'
            }`}
          >
            {currentWordWrap ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </div>

      {/* Live Preview */}
      <div className="border border-border-color rounded-lg overflow-hidden">
        <div className="px-3 py-1.5 bg-bg-tertiary border-b border-border-color text-[11px] text-text-muted">
          Preview
        </div>
        <pre
          className="p-3 bg-code-bg text-text-main overflow-x-auto m-0"
          style={{
            fontSize: `${currentFontSize}px`,
            fontFamily: config.editor?.fontFamily || FONT_FAMILY_OPTIONS[0]!.value,
            tabSize: currentTabSize,
            whiteSpace: currentWordWrap ? 'pre-wrap' : 'pre',
          }}
        >
          <code>{`function greet(name: string) {\n\treturn \`Hello, \${name}!\`;\n}`}</code>
        </pre>
      </div>
    </div>
  );
}
