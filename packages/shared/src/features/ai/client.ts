import { GoogleGenAI } from '@google/genai';
import { sanitizeErrorMessage } from '../config';

/**
 * Supported modern Gemini model identifiers:
 * - gemini-3.8-flash (Google's latest generation model for speed, code, and agentic workflows)
 * - gemini-3.5-flash (High-efficiency alternative)
 * - gemini-3.5-flash-lite (Ultra lightweight)
 */
export const AVAILABLE_GEMINI_MODELS = [
  { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash (Latest & Recommended)', isDefault: true },
  { id: 'gemini-3.5-flash', name: 'Gemini 3.5 Flash' },
  { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite' },
] as const;

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

/**
 * Creates an instance of GoogleGenAI client with error handling.
 */
export function createGenAIClient(apiKey: string): GoogleGenAI {
  const cleanKey = apiKey?.trim();
  if (!cleanKey) {
    throw new Error('Gemini API key is required. Please set it in CodeShelf configuration.');
  }

  return new GoogleGenAI({ apiKey: cleanKey });
}

/**
 * Converts raw Gemini SDK/JSON error messages into concise, user-friendly text.
 */
export function formatFriendlyAiError(message: string): string {
  const lower = message.toLowerCase();

  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded')) {
    return 'The selected Gemini model is temporarily busy due to high demand. Please try again in a few seconds or switch models in Settings.';
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('rate limit') || lower.includes('quota')) {
    return 'Gemini API rate limit or quota reached. Please wait a moment and try again.';
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('permission_denied')) {
    return 'Invalid or unauthorized Gemini API key. Please verify your key in Settings.';
  }
  if (lower.includes('404') || lower.includes('not_found') || lower.includes('model is not found')) {
    return 'The selected Gemini model is unavailable. Please choose another model in Settings.';
  }
  if (lower.includes('timeout') || lower.includes('etimedout') || lower.includes('fetch failed') || lower.includes('network')) {
    return 'Could not reach Gemini AI. Please check your internet connection and try again.';
  }

  // Extract clean message from JSON payloads returned by the SDK
  const jsonStart = message.indexOf('{');
  const jsonEnd = message.lastIndexOf('}');
  if (jsonStart >= 0 && jsonEnd > jsonStart) {
    try {
      const parsed = JSON.parse(message.slice(jsonStart, jsonEnd + 1)) as {
        error?: { message?: string };
        message?: string;
      };
      const extracted = parsed?.error?.message || parsed?.message;
      if (typeof extracted === 'string' && extracted.trim()) {
        return extracted.trim();
      }
    } catch {
      // Fall through to sanitized raw message
    }
  }

  return message.trim() || 'Something went wrong while contacting Gemini AI. Please try again.';
}

/**
 * Executes a Gemini AI call while ensuring the user's secret API key is never exposed
 * in any error messages, logs, or stack traces.
 */
export async function executeSafeAiCall<T>(
  apiKey: string,
  fn: (ai: GoogleGenAI) => Promise<T>
): Promise<T> {
  const client = createGenAIClient(apiKey);
  try {
    return await fn(client);
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : String(err);
    const safeMessage = sanitizeErrorMessage(rawMessage, apiKey);
    const friendlyMessage = formatFriendlyAiError(safeMessage);
    const sanitizedError = new Error(friendlyMessage);
    if (err instanceof Error && err.stack) {
      sanitizedError.stack = sanitizeErrorMessage(err.stack, apiKey);
    }
    throw sanitizedError;
  }
}
