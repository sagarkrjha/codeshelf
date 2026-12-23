/**
 * Strategy interface for interchangeable storage backends
 * (Electron IPC, File System Access API, localStorage, Vite dev API).
 */
export interface StorageStrategy<T> {
  readonly name: string;
  readSync(): T | null;
  write(value: T): void;
  readAsync?(): Promise<T | null>;
  subscribe?(onChange: (value: T) => void): () => void;
}

/**
 * Resolves the first storage strategy returning a non-null synchronous value.
 */
export function readFromStrategies<T>(
  strategies: readonly StorageStrategy<T>[]
): T | null {
  for (const strategy of strategies) {
    const value = strategy.readSync();
    if (value !== null) return value;
  }
  return null;
}
