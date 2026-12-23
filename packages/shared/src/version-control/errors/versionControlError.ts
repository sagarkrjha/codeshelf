export type VersionControlErrorCode =
  | 'UNAVAILABLE'
  | 'NOT_INITIALIZED'
  | 'ALREADY_INITIALIZED'
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'LOCKED'
  | 'CORRUPT_REPOSITORY'
  | 'PATH_OUTSIDE_WORKSPACE'
  | 'IO_ERROR'
  | 'UNSUPPORTED_OPERATION';

export class VersionControlError extends Error {
  readonly code: VersionControlErrorCode;
  readonly recoverable: boolean;
  readonly details?: Record<string, unknown>;

  constructor(
    code: VersionControlErrorCode,
    message: string,
    options?: { recoverable?: boolean; details?: Record<string, unknown>; cause?: unknown }
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'VersionControlError';
    this.code = code;
    this.recoverable = options?.recoverable ?? false;
    this.details = options?.details;
  }
}

export function isVersionControlError(value: unknown): value is VersionControlError {
  return value instanceof VersionControlError;
}
