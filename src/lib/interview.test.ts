import { describe, it, expect } from 'vitest';

// Test interview question count validation
function validateQuestionCount(count: unknown): { valid: boolean; error?: string } {
  const MIN = 1;
  const MAX = 50;
  const parsed = parseInt(String(count), 10);
  if (isNaN(parsed) || parsed < MIN || parsed > MAX) {
    return { valid: false, error: `Question count must be between ${MIN} and ${MAX}` };
  }
  return { valid: true };
}

describe('Interview question count validation', () => {
  it('accepts valid counts', () => {
    expect(validateQuestionCount(1)).toEqual({ valid: true });
    expect(validateQuestionCount(10)).toEqual({ valid: true });
    expect(validateQuestionCount(50)).toEqual({ valid: true });
  });

  it('rejects invalid counts', () => {
    expect(validateQuestionCount(0)).toEqual({ valid: false, error: 'Question count must be between 1 and 50' });
    expect(validateQuestionCount(51)).toEqual({ valid: false, error: 'Question count must be between 1 and 50' });
    expect(validateQuestionCount(-1)).toEqual({ valid: false, error: 'Question count must be between 1 and 50' });
    expect(validateQuestionCount('abc')).toEqual({ valid: false, error: 'Question count must be between 1 and 50' });
    expect(validateQuestionCount(null)).toEqual({ valid: false, error: 'Question count must be between 1 and 50' });
  });
});

// Test title sanitization
function sanitizeTitle(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
    .trim();
}

describe('Title sanitization', () => {
  it('strips HTML tags', () => {
    expect(sanitizeTitle('<script>alert("xss")</script>')).toBe('alert("xss")');
  });

  it('rejects empty after sanitization', () => {
    expect(sanitizeInput('')).toBe('');
    expect(sanitizeInput('<script></script>')).toBe('');
  });

  it('preserves normal text', () => {
    expect(sanitizeTitle('How does UVM work?')).toBe('How does UVM work?');
  });

  it('trims whitespace', () => {
    expect(sanitizeTitle('  Hello World  ')).toBe('Hello World!');
  });
});

function sanitizeInput(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
    .trim();
}
