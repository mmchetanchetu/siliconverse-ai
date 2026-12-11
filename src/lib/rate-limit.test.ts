import { describe, it, expect } from 'vitest';
import { rateLimit } from './rate-limit';

describe('rateLimit', () => {
  it('allows requests under the limit', async () => {
    const result = await rateLimit('test-user-1', 5, '60 s');
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it('tracks multiple requests for same user', async () => {
    await rateLimit('test-user-2', 3, '60 s');
    await rateLimit('test-user-2', 3, '60 s');
    const result = await rateLimit('test-user-2', 3, '60 s');
    expect(result.remaining).toBe(0);
    expect(result.allowed).toBe(true);
  });

  it('blocks requests over the limit', async () => {
    await rateLimit('test-user-3', 1, '60 s');
    await rateLimit('test-user-3', 1, '60 s');
    const result = await rateLimit('test-user-3', 1, '60 s');
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it('tracks different users independently', async () => {
    await rateLimit('user-a', 1, '60 s');
    const result = await rateLimit('user-b', 1, '60 s');
    expect(result.allowed).toBe(true);
  });
});
