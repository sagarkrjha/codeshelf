import { VersionControlError } from '../errors/versionControlError';
import type { VersionControlService } from '../interfaces/versionControlService';
import type { VcCapabilities } from '../models/versionControlModels';

/**
 * Explicit degraded-mode adapter used when native MiniGit is unavailable
 * (e.g., standalone browser mode or missing native runtime).
 */
export class UnavailableVersionControlAdapter implements VersionControlService {
  private readonly reason: string;

  constructor(reason = 'MiniGit native engine is not available in this environment.') {
    this.reason = reason;
  }

  getCapabilities(): VcCapabilities {
    return {
      available: false,
      backend: 'unavailable',
      supportsBranches: false,
      supportsMerge: false,
      supportsRevert: false,
      reason: this.reason,
    };
  }

  private unavailable(): never {
    throw new VersionControlError('UNAVAILABLE', this.reason, { recoverable: true });
  }

  async initializeWorkspace(): Promise<never> { this.unavailable(); }
  async getStatus(): Promise<never> { this.unavailable(); }
  async stageFiles(): Promise<never> { this.unavailable(); }
  async unstageFiles(): Promise<never> { this.unavailable(); }
  async createCommit(): Promise<never> { this.unavailable(); }
  async getCommitHistory(): Promise<never> { this.unavailable(); }
  async getCommitDetails(): Promise<never> { this.unavailable(); }
  async getDiff(): Promise<never> { this.unavailable(); }
  async createBranch(): Promise<never> { this.unavailable(); }
  async listBranches(): Promise<never> { this.unavailable(); }
  async switchBranch(): Promise<never> { this.unavailable(); }
  async mergeBranch(): Promise<never> { this.unavailable(); }
  async revertCommit(): Promise<never> { this.unavailable(); }
  async resetToCommit(): Promise<never> { this.unavailable(); }
  async getCurrentHead(): Promise<never> { this.unavailable(); }
  async verifyRepository(): Promise<never> { this.unavailable(); }
}
