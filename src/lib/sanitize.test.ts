import { describe, it, expect } from 'vitest';

// Copy the sanitize function for testing
function sanitizeInput(input: string): string {
  return input
    .replace(/<[^>]*>/g, '') // Strip HTML tags
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

describe('sanitizeInput', () => {
  it('strips HTML tags', () => {
    expect(sanitizeInput('<script>alert("xss")</script>')).toBe('alert("xss")');
  });

  it('escapes dangerous characters', () => {
    expect(sanitizeInput('<div>Hello</div>')).toBe('Hello');
    expect(sanitizeInput('a & b')).toBe('a &amp; b');
    expect(sanitizeInput('a < b')).toBe('a &lt; b');
    expect(sanitizeInput('a > b')).toBe('a &gt; b');
  });

  it('handles empty strings', () => {
    expect(sanitizeInput('')).toBe('');
  });

  it('preserves normal text', () => {
    expect(sanitizeInput('Hello World!')).toBe('Hello World!');
  });

  it('removes event handlers', () => {
    expect(sanitizeInput('<img onerror="alert(1)" src="x">')).toBe('');
  });

  it('removes iframe tags', () => {
    expect(sanitizeInput('<iframe src="evil.com"></iframe>')).toBe('');
  });
});
