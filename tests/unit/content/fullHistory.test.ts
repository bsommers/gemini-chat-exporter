import { afterEach, describe, expect, it } from 'vitest';
import { loadFullHistory } from '../../../src/content/scrapers/loadHistory';
import { scrapeUserTurn } from '../../../src/content/scrapers/userTurn';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('loadFullHistory', () => {
  it('scrolls up until no more turns load, then returns to the bottom', async () => {
    document.body.innerHTML = '<div id="s" style="overflow-y: scroll"><user-query></user-query></div>';
    const scroller = document.getElementById('s')!;
    let top = 500;
    let older = 3;
    Object.defineProperties(scroller, {
      scrollHeight: { get: () => 1000 },
      clientHeight: { get: () => 100 },
      scrollTop: {
        get: () => top,
        set: (value: number) => {
          top = value;
          if (value === 0 && older-- > 0) scroller.prepend(document.createElement('model-response'));
        }
      }
    });

    await loadFullHistory(0, 2);

    expect(scroller.querySelectorAll('model-response')).toHaveLength(3);
    expect(top).toBe(1000);
  });
});

describe('scrapeUserTurn on current Gemini markup', () => {
  it('drops the screen-reader label and finds uploads in any container', async () => {
    document.body.innerHTML = `
      <user-query>
        <user-query-file-preview><img src="data:image/png;base64,AAAA" alt="upload"></user-query-file-preview>
        <div class="query-text">
          <span class="cdk-visually-hidden">You said Draw a…</span>
          <p class="query-text-line">Draw a ninja</p>
          <p class="query-text-line">with a cape</p>
        </div>
      </user-query>`;
    const images: Parameters<typeof scrapeUserTurn>[1] = [];

    const turn = await scrapeUserTurn(document.querySelector('user-query')!, images, { value: 0 });

    expect(turn.text).toBe('Draw a ninja\nwith a cape');
    expect(images).toHaveLength(1);
    expect(turn.html).toContain('__IMAGE_PLACEHOLDER__image-0');
  });
});
