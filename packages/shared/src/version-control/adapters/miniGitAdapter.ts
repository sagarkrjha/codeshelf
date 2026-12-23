import { VersionControlError } from '../errors/versionControlError';
import type {
  CreateCommitRequest,
  GetDiffRequest,
  VersionControlService,
} from '../interfaces/versionControlService';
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

/**
 * Abstract driver boundary to be backed by the real MiniGit native SDK / C API
 * once built and linked in the desktop / VS Code runtime.
 */
export interface MiniGitDriver extends VersionControlService {}

function assertWorkspacePath(workspacePath: string): void {
  if (!workspacePath || typeof workspacePath !== 'string' || !workspacePath.trim()) {
    throw new VersionControlError('INVALID_INPUT', 'workspacePath must be a non-empty string.');
  }
}

function assertSafeRelativePaths(paths: string[]): void {
  if (!Array.isArray(paths) || paths.length === 0) {
    throw new VersionControlError('INVALID_INPUT', 'paths must be a non-empty array.');
  }
  for (const p of paths) {
    if (!p || typeof p !== 'string' || p.includes('\0')) {
      throw new VersionControlError('INVALID_INPUT', `Invalid path entry: ${String(p)}`);
    }
    const normalized = p.replace(/\\/g, '/');
    if (
      normalized.startsWith('/') ||
      /^[a-zA-Z]:/.test(normalized) ||
      normalized.split('/').some((seg) => seg === '..')
    ) {
      throw new VersionControlError(
        'PATH_OUTSIDE_WORKSPACE',
        `Path escapes workspace boundary: ${p}`,
        { details: { path: p } }
      );
    }
  }
}

function assertBranchName(name: string): void {
  if (!name || typeof name !== 'string' || !/^[a-zA-Z0-9._/-]+$/.test(name) || name.includes('..')) {
    throw new VersionControlError('INVALID_INPUT', `Invalid branch name: ${String(name)}`);
  }
}

/**
 * Validating adapter wrapping a MiniGitDriver implementation.
 * Enforces input validation and workspace boundary checks before delegating.
 */
export class MiniGitAdapter implements VersionControlService {
  private readonly driver: MiniGitDriver;

  constructor(driver: MiniGitDriver) {
    this.driver = driver;
  }

  getCapabilities(): VcCapabilities {
    return this.driver.getCapabilities();
  }

  async initializeWorkspace(workspacePath: string): Promise<void> {
    assertWorkspacePath(workspacePath);
    return this.driver.initializeWorkspace(workspacePath);
  }

  async getStatus(workspacePath: string): Promise<VcStatus> {
    assertWorkspacePath(workspacePath);
    return this.driver.getStatus(workspacePath);
  }

  async stageFiles(workspacePath: string, paths: string[]): Promise<void> {
    assertWorkspacePath(workspacePath);
    assertSafeRelativePaths(paths);
    return this.driver.stageFiles(workspacePath, paths);
  }

  async unstageFiles(workspacePath: string, paths: string[]): Promise<void> {
    assertWorkspacePath(workspacePath);
    assertSafeRelativePaths(paths);
    return this.driver.unstageFiles(workspacePath, paths);
  }

  async createCommit(workspacePath: string, request: CreateCommitRequest): Promise<VcCommitSummary> {
    assertWorkspacePath(workspacePath);
    if (!request.message || !request.message.trim()) {
      throw new VersionControlError('INVALID_INPUT', 'Commit message must be non-empty.');
    }
    if (!request.author?.name?.trim() || !request.author?.email?.trim()) {
      throw new VersionControlError('INVALID_INPUT', 'Commit author name and email are required.');
    }
    return this.driver.createCommit(workspacePath, request);
  }

  async getCommitHistory(workspacePath: string, limit?: number): Promise<VcCommitSummary[]> {
    assertWorkspacePath(workspacePath);
    if (limit !== undefined && (!Number.isInteger(limit) || limit <= 0)) {
      throw new VersionControlError('INVALID_INPUT', 'limit must be a positive integer.');
    }
    return this.driver.getCommitHistory(workspacePath, limit);
  }

  async getCommitDetails(workspacePath: string, commitId: string): Promise<VcCommitDetails> {
    assertWorkspacePath(workspacePath);
    if (!commitId || !commitId.trim()) {
      throw new VersionControlError('INVALID_INPUT', 'commitId must be non-empty.');
    }
    return this.driver.getCommitDetails(workspacePath, commitId);
  }

  async getDiff(workspacePath: string, request?: GetDiffRequest): Promise<VcDiffResult> {
    assertWorkspacePath(workspacePath);
    if (request?.paths) assertSafeRelativePaths(request.paths);
    return this.driver.getDiff(workspacePath, request);
  }

  async createBranch(workspacePath: string, name: string): Promise<VcBranchInfo> {
    assertWorkspacePath(workspacePath);
    assertBranchName(name);
    return this.driver.createBranch(workspacePath, name);
  }

  async listBranches(workspacePath: string): Promise<VcBranchInfo[]> {
    assertWorkspacePath(workspacePath);
    return this.driver.listBranches(workspacePath);
  }

  async switchBranch(workspacePath: string, name: string): Promise<VcBranchInfo> {
    assertWorkspacePath(workspacePath);
    assertBranchName(name);
    return this.driver.switchBranch(workspacePath, name);
  }

  async mergeBranch(
    workspacePath: string,
    sourceBranch: string
  ): Promise<{ merged: boolean; conflicts: string[] }> {
    assertWorkspacePath(workspacePath);
    assertBranchName(sourceBranch);
    return this.driver.mergeBranch(workspacePath, sourceBranch);
  }

  async revertCommit(
    workspacePath: string,
    commitId: string,
    author: VcAuthor
  ): Promise<VcCommitSummary> {
    assertWorkspacePath(workspacePath);
    if (!commitId || !commitId.trim()) {
      throw new VersionControlError('INVALID_INPUT', 'commitId must be non-empty.');
    }
    if (!author?.name?.trim() || !author?.email?.trim()) {
      throw new VersionControlError('INVALID_INPUT', 'Revert author name and email are required.');
    }
    return this.driver.revertCommit(workspacePath, commitId, author);
  }

  async resetToCommit(
    workspacePath: string,
    commitId: string,
    mode: 'soft' | 'mixed' | 'hard' = 'mixed'
  ): Promise<void> {
    assertWorkspacePath(workspacePath);
    if (!commitId || !commitId.trim()) {
      throw new VersionControlError('INVALID_INPUT', 'commitId must be non-empty.');
    }
    return this.driver.resetToCommit(workspacePath, commitId, mode);
  }

  async getCurrentHead(workspacePath: string): Promise<string | null> {
    assertWorkspacePath(workspacePath);
    return this.driver.getCurrentHead(workspacePath);
  }

  async verifyRepository(workspacePath: string): Promise<VcRepositoryVerification> {
    assertWorkspacePath(workspacePath);
    return this.driver.verifyRepository(workspacePath);
  }
}
