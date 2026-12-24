import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  extractAiModeChat,
  getAiModeTitle,
  hasAiModeConversation
} from '../../../src/content/aiMode';
import { detectActiveSource, extractChat, getChatTitle } from '../../../src/content/extractor';

const fixturesDir = path.resolve(__dirname, '../../fixtures');
const threadFixture = fs.readFileSync(path.join(fixturesDir, 'aiModeThread.html'), 'utf8');
const landingFixture = fs.readFileSync(path.join(fixturesDir, 'aiModeLanding.html'), 'utf8');

describe('Google AI Mode adapter', () => {
  beforeEach(() => {
    document.title = 'sample harness discussion - Google Search';
    document.body.innerHTML = '';
  });

  it('returns false and empty extraction on the webhp landing page', async () => {
    document.title = 'Google';
    document.body.innerHTML = landingFixture;

    expect(hasAiModeConversation(document)).toBe(false);
    expect(getAiModeTitle(document)).toBeNull();

    const data = await extractAiModeChat(document);
    expect(data.source).toBe('ai-mode');
    expect(data.turns).toEqual([]);
    expect(data.images).toEqual([]);
  });

  it('detects conversation title from the AI Mode h1 heading with fallbacks', () => {
    document.body.innerHTML = threadFixture;
    expect(hasAiModeConversation(document)).toBe(true);
    expect(getAiModeTitle(document)).toBe('sample harness discussion');

    document.querySelector('h1')?.remove();
    expect(getAiModeTitle(document)).toBe('sample harness discussion');

    document.title = 'Google';
    expect(getAiModeTitle(document)).toBe('are ai models eating the harness');
  });

  it('extracts multi-turn AI Mode thread cleanly without UI noise or favicons', async () => {
    document.body.innerHTML = threadFixture;
    const data = await extractAiModeChat(document);

    expect(data.source).toBe('ai-mode');
    expect(data.title).toBe('sample harness discussion');
    expect(data.turns.map((t) => t.role)).toEqual(['user', 'model', 'user', 'model']);
    expect(data.images).toEqual([]);

    // User turns exclude action button labels ("CopiedCopyEdit")
    expect(data.turns[0]!.text).toBe('are ai models eating the harness');
    expect(data.turns[2]!.text).toBe('summarize the shift for coding agents');

    // Model turn 1 strips highlights, citation pills, feedback bar, SR heading
    const model1 = data.turns[1]!;
    expect(model1.text).toContain('Yes, AI models are absorbing the traditional harness.');
    expect(model1.text).toContain('Multi-agent routing');
    expect(model1.text).toContain('sandboxing and cost control');
    expect(model1.text).not.toContain('[Highlight start]');
    expect(model1.text).not.toContain('[Highlight end]');
    expect(model1.text).not.toContain('hellofig.io');
    expect(model1.text).not.toContain('Good response');
    expect(model1.text).not.toContain('AI Mode reply for');
    expect(model1.html).toContain('<h3>What Models Are Absorbing</h3>');
    expect(model1.html).toContain('<p>');
    expect(model1.html).not.toContain('<mark');

    // RHS citations are extracted and deduplicated by URL
    expect(model1.citations).toHaveLength(2);
    expect(model1.citations![0]).toMatchObject({
      index: '1',
      title: 'The Model Is Eating the Harness',
      url: 'https://example.org/model-eating-harness',
      snippet: 'A look at how foundation models absorb orchestration logic.'
    });
    expect(model1.citations![1]).toMatchObject({
      index: '2',
      title: 'Podcast: Why Models Eat Harnesses',
      url: 'https://example.com/podcast-harness'
    });

    // Model turn 2 preserves KG entity <span role="button"> inside table and inline <code>
    const model2 = data.turns[3]!;
    expect(model2.text).toContain('Claude Code');
    expect(model2.text).toContain('SKILL.md');
    expect(model2.text).not.toContain('Good response');
    expect(model2.html).toContain('<h3>Summary Table</h3>');
    expect(model2.html).toContain('<code>agy</code>');
    expect(model2.html).not.toMatch(/<td[^>]*>\s*<p>/i);
    expect(model2.html).not.toMatch(/<strong>\s*<strong>/i);
    expect(model2.citations).toHaveLength(1);
    expect(model2.citations![0]!.url).toBe('https://example.net/agent-runtime');
  });

  it('dispatches through extractor.ts when AI Mode DOM is present', async () => {
    document.body.innerHTML = threadFixture;

    expect(detectActiveSource()).toBe('ai-mode');
    expect(getChatTitle()).toBe('sample harness discussion');

    const data = await extractChat();
    expect(data.source).toBe('ai-mode');
    expect(data.turns).toHaveLength(4);
  });
});
