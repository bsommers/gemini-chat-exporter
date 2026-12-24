import { describe, it, expect } from 'vitest';
import { detectPageSource } from '../../../src/shared/supportedUrls';

describe('detectPageSource', () => {
  it('identifies Gemini URLs', () => {
    expect(detectPageSource('https://gemini.google.com/app')).toBe('gemini');
    expect(detectPageSource('https://gemini.google.com/app/abc123')).toBe('gemini');
  });

  it('identifies Google Search AI Mode URLs and landing pages', () => {
    expect(detectPageSource('https://www.google.com/search?q=test&udm=50')).toBe('ai-mode');
    expect(detectPageSource('https://www.google.com/webhp')).toBe('ai-mode');
    expect(detectPageSource('https://www.google.com/')).toBe('ai-mode');
    expect(detectPageSource('https://google.co.uk/search?q=test&udm=50')).toBe('ai-mode');
    expect(detectPageSource('https://share.google/aimode/RaGx5zRpnJ4102wOC')).toBe('ai-mode');
  });

  it('rejects unsupported URLs and malformed strings', () => {
    expect(detectPageSource(undefined)).toBeNull();
    expect(detectPageSource('')).toBeNull();
    expect(detectPageSource('not-a-url')).toBeNull();
    expect(detectPageSource('chrome://extensions')).toBeNull();
    expect(detectPageSource('https://mail.google.com/mail/u/0/')).toBeNull();
    expect(detectPageSource('https://share.google/other/abc')).toBeNull();
    expect(detectPageSource('https://www.google.com/maps')).toBeNull();
    expect(detectPageSource('https://example.com/search?udm=50')).toBeNull();
  });
});
