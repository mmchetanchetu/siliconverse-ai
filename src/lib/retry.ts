/**
 * SiliconVerse AI — Retry Utility with Exponential Backoff
 * Provides resilience for external API calls (Groq, Hugging Face, etc.)
 */

import { REQUEST_TIMEOUT_MS } from './constants';

/**
 * Fetch with timeout using AbortController
 */
export async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Execute a function with retry and exponential backoff
 *
 * @param fn - Async function to execute
 * @param options - Retry configuration
 * @param options.maxRetries - Maximum number of retry attempts (default: 3)
 * @param options.baseDelay - Base delay in ms (default: 1000)
 * @param options.maxDelay - Maximum delay in ms (default: 10000)
 * @param options.retryable - Function to determine if error is retryable (default: retry on 5xx and network errors)
 * @returns The result of the function
 * @throws The last error if all retries are exhausted
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    baseDelay?: number;
    maxDelay?: number;
    retryable?: (error: unknown) => boolean;
  } = {}
): Promise<T> {
  const {
    maxRetries = 3,
    baseDelay = 1000,
    maxDelay = 10000,
    retryable = defaultRetryable,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt === maxRetries || !retryable(error)) {
        throw error;
      }

      const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

/**
 * Default retryable check: retry on 5xx HTTP errors and network errors
 */
function defaultRetryable(error: unknown): boolean {
  if (error instanceof Response) {
    return error.status >= 500;
  }
  if (error instanceof Error) {
    // Network errors (fetch failures, timeouts, etc.)
    return (
      error.name === 'TypeError' ||
      error.name === 'AbortError' ||
      error.message.includes('fetch') ||
      error.message.includes('network')
    );
  }
  return false;
}

/**
 * Wrap a fetch call with retry logic
 */
export async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries: number = 3
): Promise<Response> {
  return retryWithBackoff(() => fetchWithTimeout(url, options), { maxRetries });
}
