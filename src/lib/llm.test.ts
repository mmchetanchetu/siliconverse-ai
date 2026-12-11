import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('completeChat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROQ_API_KEY = 'test-key';
  });

  it('returns AI response from Groq API', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: vi.fn().mockResolvedValue({
        choices: [{ message: { content: 'Test response' } }],
      }),
    }) as any;

    const { completeChat } = await import('./llm');
    const result = await completeChat('System prompt', 'User question');
    expect(result).toBe('Test response');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-key',
        }),
      })
    );
  });

  it('throws error when Groq API fails', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      text: vi.fn().mockResolvedValue('Unauthorized'),
    }) as any;

    const { completeChat } = await import('./llm');
    await expect(completeChat('System', 'User')).rejects.toThrow(
      'Groq API error: 401 Unauthorized'
    );
  });

  it('returns offline message when no API key', async () => {
    const originalKey = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;

    const { completeChat } = await import('./llm');
    const result = await completeChat('System', 'Test question');
    expect(result).toContain('offline mode');
    expect(result).toContain('Test question');

    process.env.GROQ_API_KEY = originalKey;
  });
});

describe('generateEmbedding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.HF_API_KEY = 'test-key';
  });

  it('returns embedding vector from HF API', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: vi.fn().mockResolvedValue([0.1, 0.2, 0.3]),
    }) as any;

    const { generateEmbedding } = await import('./llm');
    const result = await generateEmbedding('test text');
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
  });

  it('returns dummy vector when no API key', async () => {
    const originalKey = process.env.HF_API_KEY;
    delete process.env.HF_API_KEY;

    const { generateEmbedding } = await import('./llm');
    const result = await generateEmbedding('test');
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(384);

    process.env.HF_API_KEY = originalKey;
  });
});
