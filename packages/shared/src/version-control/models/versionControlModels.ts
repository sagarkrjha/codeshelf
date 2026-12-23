export interface VcAuthor {
  name: string;
  email: string;
}

export interface VcCommitSummary {
  id: string;
  parentIds: string[];
  message: string;
  author: VcAuthor;
  timestamp: string;
}

export interface VcFileChange {
  path: string;
  status: 'added' | 'modified' | 'deleted' | 'untracked' | 'conflicted';
}

export interface VcCommitDetails extends VcCommitSummary {
  changes: VcFileChange[];
}

export interface VcStatus {
  initialized: boolean;
  head: string | null;
  branch: string | null;
  staged: VcFileChange[];
  unstaged: VcFileChange[];
  untracked: string[];
  conflicts: string[];
}

export interface VcBranchInfo {
  name: string;
  head: string | null;
  isCurrent: boolean;
}

export interface VcDiffResult {
  fromRef?: string;
  toRef?: string;
  files: Array<{
    path: string;
    patch: string;
  }>;
}

export interface VcRepositoryVerification {
  ok: boolean;
  issues: string[];
}

export interface VcCapabilities {
  available: boolean;
  backend: 'minigit' | 'unavailable';
  version?: string;
  supportsBranches: boolean;
  supportsMerge: boolean;
  supportsRevert: boolean;
  reason?: string;
}
