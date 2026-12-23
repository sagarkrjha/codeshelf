import type {
  VcAuthor,
  VcBranchInfo,
  VcCapabilities,
  VcCommitDetails,
  VcCommitSummary,
  VcDiffResult,
  VcRepositoryVerification,
  VcStatus,
} from '../models/versionControlModels';

export interface CreateCommitRequest {
  message: string;
  author: VcAuthor;
}

export interface GetDiffRequest {
  fromRef?: string;
  toRef?: string;
  paths?: string[];
}

export interface VersionControlService {
  getCapabilities(): VcCapabilities;
  initializeWorkspace(workspacePath: string): Promise<void>;
  getStatus(workspacePath: string): Promise<VcStatus>;
  stageFiles(workspacePath: string, paths: string[]): Promise<void>;
  unstageFiles(workspacePath: string, paths: string[]): Promise<void>;
  createCommit(workspacePath: string, request: CreateCommitRequest): Promise<VcCommitSummary>;
  getCommitHistory(workspacePath: string, limit?: number): Promise<VcCommitSummary[]>;
  getCommitDetails(workspacePath: string, commitId: string): Promise<VcCommitDetails>;
  getDiff(workspacePath: string, request?: GetDiffRequest): Promise<VcDiffResult>;
  createBranch(workspacePath: string, name: string): Promise<VcBranchInfo>;
  listBranches(workspacePath: string): Promise<VcBranchInfo[]>;
  switchBranch(workspacePath: string, name: string): Promise<VcBranchInfo>;
  mergeBranch(workspacePath: string, sourceBranch: string): Promise<{ merged: boolean; conflicts: string[] }>;
  revertCommit(workspacePath: string, commitId: string, author: VcAuthor): Promise<VcCommitSummary>;
  resetToCommit(workspacePath: string, commitId: string, mode?: 'soft' | 'mixed' | 'hard'): Promise<void>;
  getCurrentHead(workspacePath: string): Promise<string | null>;
  verifyRepository(workspacePath: string): Promise<VcRepositoryVerification>;
}
