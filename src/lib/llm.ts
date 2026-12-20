/**
 * SiliconVerse AI — LLM Layer
 * Uses Groq (chat) + Hugging Face (embeddings) free tiers.
 * Includes retry logic, timeouts, and graceful degradation.
 */

import { fetchWithRetry, fetchWithTimeout, retryWithBackoff } from './retry';
import { REQUEST_TIMEOUT_MS } from './constants';

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const HF_API_KEY = process.env.HF_API_KEY;
// Groq retired llama-3.1-8b-instant / llama-3.3-70b-versatile on 2026-08-16.
// GPT-OSS models are the recommended replacements; override with GROQ_MODEL if needed.
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const GROQ_FALLBACK_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const HF_EMBED_MODEL = 'sentence-transformers/all-MiniLM-L6-v2';

function isRetryableGroqError(error: unknown): boolean {
  if (error instanceof Error) {
    const match = error.message.match(/Groq API error: (\d{3})/);
    if (match) {
      const status = Number(match[1]);
      return status === 429 || status >= 500;
    }
    return error.name === 'TypeError' || error.name === 'AbortError' || error.name === 'TimeoutError';
  }
  return false;
}

function isModelUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /Groq API error: (400|403|404)/.test(message) && /model|decommission|does not exist|not found|access/i.test(message);
}

/**
 * Chat completion via Groq with retry, automatic model fallback and graceful degradation
 */
export async function completeChat(
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.7
): Promise<string> {
  if (!GROQ_API_KEY) {
    return `[AI response (offline mode)]\n\n${userPrompt}\n\n(Add GROQ_API_KEY to .env.local for real AI responses)`;
  }

  const models = Array.from(new Set([GROQ_MODEL, ...GROQ_FALLBACK_MODELS]));
  let lastError: unknown = null;

  for (const model of models) {
    try {
      return await retryWithBackoff(
        async () => {
          const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${GROQ_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
              ],
              temperature,
              max_tokens: 2048,
            }),
          });

          if (!res.ok) {
            const err = await res.text();
            const requestId = res.headers?.get?.('x-request-id') || '';
            const wrapped: any = new Error(`Groq API error: ${res.status} ${err}`);
            wrapped.status = res.status;
            wrapped.requestId = requestId;
            throw wrapped;
          }

          const data = await res.json();
          const content = data.choices?.[0]?.message?.content || '';
          if (!content) {
            throw new Error('Groq API error: 502 empty response from model');
          }
          return content;
        },
        { maxRetries: 2, retryable: isRetryableGroqError }
      );
    } catch (error) {
      lastError = error;
      if (isModelUnavailableError(error)) {
        continue;
      }
      throw error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Groq API error: no available model');
}

/**
 * Generate embeddings via Hugging Face Inference API with retry
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  if (!HF_API_KEY) {
    // Return a deterministic dummy vector for offline dev
    const arr = new Array(384).fill(0);
    for (let i = 0; i < text.length; i++) {
      arr[i % 384] += text.charCodeAt(i);
    }
    const norm = Math.sqrt(arr.reduce((sum, v) => sum + v * v, 0));
    return arr.map((v) => v / (norm || 1));
  }

  return retryWithBackoff(
    async () => {
      const res = await fetchWithTimeout(
        `https://api-inference.huggingface.co/pipeline/feature-extraction/${HF_EMBED_MODEL}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${HF_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ inputs: text, options: { wait_for_model: true } }),
        }
      );

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`HF Embedding error: ${res.status} ${err}`);
      }

      const data = await res.json();
      return Array.isArray(data) ? data : data[0];
    },
    { maxRetries: 3 }
  );
}
