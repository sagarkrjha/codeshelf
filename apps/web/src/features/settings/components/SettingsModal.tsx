import React, { useEffect, useState } from 'react';
import {
  Settings,
  Palette,
  Type,
  Key,
  Sliders,
  X,
  Sun,
  Moon,
  Monitor,
  Check,
  Eye,
  EyeOff,
  Trash2,
  AlertTriangle,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import {
  AVAILABLE_GEMINI_MODELS,
  DEFAULT_CODESHELF_CONFIG,
  DEFAULT_GEMINI_MODEL,
  isValidGeminiApiKeyFormat,
  maskApiKey,
  type CodeShelfConfig,
} from '@codeshelf/shared';
import { getLocalConfig, saveLocalConfig } from '../../storage/storage';
import {
  COLOR_SCHEMES,
  FONT_FAMILY_OPTIONS,
  applyAppearanceSettings,
  type ColorSchemeId,
} from '../appearance';

type SettingsSection = 'appearance' | 'editor' | 'api' | 'sync';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (config: CodeShelfConfig) => void;
}

const SECTIONS: Array<{ id: SettingsSection; label: string; icon: React.ReactNode }> = [
  { id: 'appearance', label: 'Appearance', icon: <Palette size={15} /> },
  { id: 'editor', label: 'Editor & Font', icon: <Type size={15} /> },
  { id: 'api', label: 'API Keys', icon: <Key size={15} /> },
  { id: 'sync', label: 'Sync & Defaults', icon: <Sliders size={15} /> },
];

export function SettingsModal({ isOpen, onClose, onSaved }: SettingsModalProps) {
  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance');
  const [config, setConfig] = useState<CodeShelfConfig>(() => getLocalConfig());
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      const latest = getLocalConfig();
      setConfig(latest);
      setApiKeyInput(latest.geminiApiKey || '');
      setStatusMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const updateConfig = (partial: Partial<CodeShelfConfig>) => {
    const saved = saveLocalConfig(partial);
    setConfig(saved);
    applyAppearanceSettings(saved);
    onSaved?.(saved);
  };

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = apiKeyInput.trim();
    if (!clean) {
      setStatusMsg({ type: 'error', text: 'Please enter an API key or click Clear to remove it.' });
      return;
    }
    if (!isValidGeminiApiKeyFormat(clean)) {
      setStatusMsg({ type: 'error', text: 'Invalid Gemini API key format (must be >= 8 chars with no whitespace).' });
      return;
    }
    updateConfig({ geminiApiKey: clean, geminiModel: config.geminiModel || DEFAULT_GEMINI_MODEL });
    setStatusMsg({ type: 'success', text: 'API key saved to ~/.codeshelf/config.json.' });
  };

  const handleClearApiKey = () => {
    updateConfig({ geminiApiKey: undefined });
    setApiKeyInput('');
    setStatusMsg({ type: 'success', text: 'Gemini API key removed.' });
  };

  const handleResetDefaults = () => {
    updateConfig({
      theme: DEFAULT_CODESHELF_CONFIG.theme,
      colorScheme: 'blue',
      editor: { ...DEFAULT_CODESHELF_CONFIG.editor },
      autoSync: DEFAULT_CODESHELF_CONFIG.autoSync,
      syncIntervalMs: DEFAULT_CODESHELF_CONFIG.syncIntervalMs,
      defaultLanguage: DEFAULT_CODESHELF_CONFIG.defaultLanguage,
      defaultCategory: DEFAULT_CODESHELF_CONFIG.defaultCategory,
    });
    setStatusMsg({ type: 'success', text: 'Appearance and editor settings reset to defaults.' });
  };

  const currentMasked = maskApiKey(config.geminiApiKey);
  const currentFontSize = config.editor?.fontSize ?? 14;
  const currentTabSize = config.editor?.tabSize ?? 2;
  const currentWordWrap = config.editor?.wordWrap ?? true;
  const currentScheme = (config.colorScheme || 'blue') as ColorSchemeId;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-bg-secondary border border-border-color rounded-xl w-full max-w-3xl max-h-[85vh] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border-color flex items-center justify-between bg-bg-tertiary">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-accent/15 text-accent">
              <Settings size={18} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-text-main leading-tight">Settings</h2>
              <p className="text-[11px] text-text-muted mt-0.5">
                Customize themes, color schemes, typography, API keys, and defaults
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-text-muted hover:text-text-main p-1 rounded-md transition-colors cursor-pointer"
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Navigation */}
          <nav className="w-48 shrink-0 border-r border-border-color bg-bg-primary/40 p-2 flex flex-col gap-1">
            {SECTIONS.map((sec) => {
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(sec.id);
                    setStatusMsg(null);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-accent/15 text-accent border border-accent/30'
                      : 'text-text-muted hover:text-text-main hover:bg-bg-tertiary border border-transparent'
                  }`}
                >
                  {sec.icon}
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
            {statusMsg && (
              <div
                className={`text-xs p-2.5 rounded-lg flex items-center gap-2 border ${
                  statusMsg.type === 'success'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                }`}
              >
                {statusMsg.type === 'success' ? (
                  <Check size={14} className="shrink-0 text-emerald-400" />
                ) : (
                  <AlertTriangle size={14} className="shrink-0 text-rose-400" />
                )}
                <span>{statusMsg.text}</span>
              </div>
            )}

            {/* Appearance */}
            {activeSection === 'appearance' && (
              <div className="flex flex-col gap-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2.5">
                    Theme Mode
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        { id: 'dark', label: 'Dark', icon: <Moon size={16} /> },
                        { id: 'light', label: 'Light', icon: <Sun size={16} /> },
                        { id: 'system', label: 'System', icon: <Monitor size={16} /> },
                      ] as const
                    ).map((t) => {
                      const active = (config.theme || 'dark') === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => updateConfig({ theme: t.id })}
                          className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                            active
                              ? 'border-accent bg-accent/15 text-accent'
                              : 'border-border-color bg-bg-primary/50 text-text-muted hover:text-text-main hover:border-text-muted'
                          }`}
                        >
                          {t.icon}
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2.5">
                    Color Scheme
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {COLOR_SCHEMES.map((scheme) => {
                      const active = currentScheme === scheme.id;
                      return (
                        <button
                          key={scheme.id}
                          type="button"
                          onClick={() => updateConfig({ colorScheme: scheme.id })}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                            active
                              ? 'border-accent bg-accent/10 text-text-main'
                              : 'border-border-color bg-bg-primary/50 text-text-muted hover:text-text-main'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-white/20"
                            style={{ backgroundColor: scheme.accent }}
                          />
                          <span className="truncate">{scheme.label}</span>
                          {active && <Check size={13} className="ml-auto text-accent shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Editor & Font */}
            {activeSection === 'editor' && (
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
            )}

            {/* API Keys */}
            {activeSection === 'api' && (
              <form onSubmit={handleSaveApiKey} className="flex flex-col gap-4">
                {currentMasked ? (
                  <div className="bg-bg-primary/80 border border-border-color rounded-lg p-3 text-xs flex items-center justify-between">
                    <div>
                      <span className="text-text-muted block text-[11px]">Active Gemini Key:</span>
                      <span className="font-mono text-emerald-400 font-semibold">{currentMasked}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearApiKey}
                      className="btn text-xs py-1 px-2 text-rose-400 hover:text-rose-300 border-rose-500/30 hover:bg-rose-500/10"
                    >
                      <Trash2 size={12} /> Clear
                    </button>
                  </div>
                ) : (
                  <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-xs text-blue-300 leading-relaxed">
                    Add your Google Gemini API key to enable AI Autofill and conventional commit messages.
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-text-main flex items-center justify-between">
                    <span>Gemini API Key</span>
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-accent hover:underline inline-flex items-center gap-1"
                    >
                      Get key <ExternalLink size={10} />
                    </a>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-text-muted">
                      <Key size={14} />
                    </div>
                    <input
                      type={showKey ? 'text' : 'password'}
                      placeholder="AIzaSy..."
                      className="search-input w-full pl-8 pr-9 py-2 text-xs font-mono"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-text-muted hover:text-text-main cursor-pointer"
                      onClick={() => setShowKey((prev) => !prev)}
                      title={showKey ? 'Hide key' : 'Show key'}
                    >
                      {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-text-main">Gemini Model</label>
                  <select
                    className="search-input w-full text-xs"
                    value={config.geminiModel || DEFAULT_GEMINI_MODEL}
                    onChange={(e) => updateConfig({ geminiModel: e.target.value })}
                  >
                    {AVAILABLE_GEMINI_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="text-[11px] text-text-muted leading-normal">
                  Stored exclusively in <code className="font-mono text-text-main">~/.codeshelf/config.json</code>. Never saved to <code className="font-mono">localStorage</code>.
                </p>

                <div className="flex justify-end">
                  <button type="submit" className="btn btn-primary text-xs py-1.5 px-4">
                    <Check size={13} /> Save API Key
                  </button>
                </div>
              </form>
            )}

            {/* Sync & Defaults */}
            {activeSection === 'sync' && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between p-3 rounded-lg border border-border-color bg-bg-primary/40">
                  <div>
                    <div className="text-xs font-medium text-text-main">Auto-Sync</div>
                    <div className="text-[11px] text-text-muted">
                      Keep snippets synchronized with ~/.codeshelf automatically
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateConfig({ autoSync: !(config.autoSync ?? true) })}
                    className={`btn text-xs py-1 px-3 ${
                      config.autoSync !== false ? 'border-accent text-accent bg-accent/10' : ''
                    }`}
                  >
                    {config.autoSync !== false ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-text-main block mb-1.5">
                      Default Language
                    </label>
                    <input
                      type="text"
                      className="search-input text-xs"
                      value={config.defaultLanguage || 'typescript'}
                      onChange={(e) => updateConfig({ defaultLanguage: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-text-main block mb-1.5">
                      Default Category
                    </label>
                    <input
                      type="text"
                      className="search-input text-xs"
                      value={config.defaultCategory || 'General'}
                      onChange={(e) => updateConfig({ defaultCategory: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-text-main block mb-1.5">
                    Sync Interval (ms)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    className="search-input text-xs font-mono"
                    value={config.syncIntervalMs ?? 5000}
                    onChange={(e) =>
                      updateConfig({ syncIntervalMs: Math.max(1000, Number(e.target.value) || 5000) })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border-color bg-bg-tertiary flex items-center justify-between">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="btn text-xs py-1.5 px-3 text-text-muted hover:text-text-main"
          >
            <RotateCcw size={13} /> Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-primary text-xs py-1.5 px-4"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
