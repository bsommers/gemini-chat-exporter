const TURNS = 'user-query, model-response';

/** Nearest ancestor of the conversation that actually scrolls. */
function findScroller(el: Element): HTMLElement | null {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (/(auto|scroll)/.test(overflowY) && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

/**
 * Gemini only renders recent turns until the user scrolls up. Keep scrolling to
 * the top until no more turns appear, then return to the bottom.
 */
export async function loadFullHistory(waitMs = 800, quietRounds = 4, maxRounds = 300): Promise<void> {
  const first = document.querySelector(TURNS);
  const scroller = first && findScroller(first);
  if (!scroller) return;

  let count = 0;
  let quiet = 0;
  for (let round = 0; round < maxRounds && quiet < quietRounds; round++) {
    // Step away from the top first so that arriving there fires a scroll event.
    scroller.scrollTop = 1;
    scroller.scrollTop = 0;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    const now = document.querySelectorAll(TURNS).length;
    quiet = now > count ? 0 : quiet + 1;
    count = now;
  }
  scroller.scrollTop = scroller.scrollHeight;
}
