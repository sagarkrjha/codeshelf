import type { CreateSnippetInput, Snippet, UpdateSnippetInput } from '@codeshelf/shared';
import {
  addSnippet,
  deleteSnippet,
  getLocalSnippets,
  getSnippetById,
  revertToRevision,
  subscribeToSnippetChanges,
  updateSnippet,
} from './storage';

/**
 * Repository facade isolating snippet CRUD from cache hydration and persistence mechanics.
 */
export interface SnippetRepository {
  list(): Snippet[];
  getById(id: string): Snippet | undefined;
  create(input: CreateSnippetInput): Snippet;
  update(id: string, input: UpdateSnippetInput): Snippet | null;
  revert(id: string, targetVersion: number): Snippet | null;
  remove(id: string): boolean;
  subscribe(callback: (snippets: Snippet[]) => void): () => void;
}

export const snippetRepository: SnippetRepository = {
  list: getLocalSnippets,
  getById: getSnippetById,
  create: addSnippet,
  update: updateSnippet,
  revert: revertToRevision,
  remove: deleteSnippet,
  subscribe: subscribeToSnippetChanges,
};
