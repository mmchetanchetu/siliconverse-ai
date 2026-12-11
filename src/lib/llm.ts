/**
 * SiliconVerse AI — 100% Free LLM Layer
 * Uses Groq (chat) + Hugging Face (embeddings) free tiers.
 * No API key required for local development if you set them in .env.local
 */

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const HF_API_KEY = process.env.HF_API_KEY;
const GROQ_MODEL = 'llama-3.1-8b-instant'; // Groq free tier
const HF_EMBED_MODEL = 'sentence-transformers/all-MiniLM-L6-v2';
const REQUEST_TIMEOUT_MS = 30000; // 30 second timeout

/**
 * Helper: fetch with timeout using AbortController
 */
async function fetchWithTimeout(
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
 * Chat completion via Groq (free, extremely fast)
 */
export async function completeChat(
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.7
): Promise<string> {
  if (!GROQ_API_KEY) {
    // Fallback mock for local development without API key
    return `[AI response (offline mode)]\n\n${userPrompt}\n\n(Add GROQ_API_KEY to .env.local for real AI responses)`;
  }

  const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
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
    throw new Error(`Groq API error: ${res.status} ${err}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Generate embeddings via Hugging Face Inference API (free tier)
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
}
