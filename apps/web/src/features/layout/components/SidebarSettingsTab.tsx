import type { AppUpdateInfo } from '@codeshelf/shared';
import {
  Download,
  FileArchive,
  FolderGit2,
  RotateCcw,
  Settings,
  Sparkles,
  Upload,
} from 'lucide-react';

export interface SidebarSettingsTabProps {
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

export function SidebarSettingsTab({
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
}: SidebarSettingsTabProps) {
  return (
    <div className="flex-1 flex flex-col overflow-y-auto p-3 gap-3">
      {onOpenSettings && (
        <button
          type="button"
          className="btn btn-primary justify-center text-xs py-2 cursor-pointer"
          onClick={onOpenSettings}
        >
          <Settings size={13} /> Open Full Settings
        </button>
      )}

      <div className="text-xs uppercase text-text-muted font-semibold tracking-wider">
        Import & Export
      </div>
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          className="btn justify-center text-xs py-1.5 cursor-pointer"
          onClick={onImportMarkdown}
        >
          <Upload size={13} /> Import Markdown
        </button>
        <button
          type="button"
          className="btn justify-center text-xs py-1.5 cursor-pointer"
          onClick={onExportGitSync}
        >
          <FolderGit2 size={13} /> Export Git Sync Manifest
        </button>
      </div>

      <div className="text-xs uppercase text-text-muted font-semibold tracking-wider mt-2">
        Backups
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          className="btn justify-center text-xs p-1.5 cursor-pointer"
          onClick={onRestoreBackup}
        >
          <RotateCcw size={12} /> Restore
        </button>
        <button
          type="button"
          className="btn justify-center text-xs p-1.5 cursor-pointer"
          onClick={onExportBackup}
        >
          <Download size={12} /> Backup
        </button>
      </div>
      {onExportCompressedBackup && (
        <button
          type="button"
          className="btn justify-center text-xs py-1 text-purple-300 border-purple-500/25 bg-purple-500/10 hover:border-purple-400 cursor-pointer"
          onClick={onExportCompressedBackup}
        >
          <FileArchive size={12} className="text-purple-400" /> Compressed (.json.gz)
        </button>
      )}

      <div className="text-xs uppercase text-text-muted font-semibold tracking-wider mt-2">
        AI Configuration
      </div>
      <button
        type="button"
        className={`btn justify-center text-xs py-1.5 cursor-pointer ${
          hasGeminiKey
            ? 'text-emerald-400 border-emerald-500/25 bg-emerald-500/10 hover:border-emerald-400'
            : 'text-blue-400 border-blue-500/25 bg-blue-500/10 hover:border-blue-400'
        }`}
        onClick={onOpenGeminiKey}
      >
        <Sparkles size={13} className={hasGeminiKey ? 'text-emerald-400' : 'text-blue-400'} />
        <span>{hasGeminiKey ? 'Gemini Key Configured' : 'Configure Gemini API Key'}</span>
      </button>

      <div className="text-xs uppercase text-text-muted font-semibold tracking-wider mt-2">
        Application
      </div>
      <div className="p-2 rounded bg-bg-primary/40 border border-border-color flex justify-between items-center text-xs">
        <span className="font-mono text-text-muted">CodeShelf v{appVersion}</span>
        <button
          type="button"
          className={`btn text-xs py-0.5 px-2 cursor-pointer ${
            updateInfo?.hasUpdate ? 'border-accent text-blue-400 font-semibold' : ''
          }`}
          onClick={onOpenUpdates}
        >
          <Sparkles size={11} className={updateInfo?.hasUpdate ? 'text-accent' : ''} />
          {updateInfo?.hasUpdate ? 'Update Available' : 'Check Updates'}
        </button>
      </div>
    </div>
  );
}
