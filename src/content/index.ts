import { detectActiveSource, extractChat, getChatTitle } from './extractor';
import { getAiModeTitle } from './aiMode';

interface ContentMessage {
  action: 'getTitle' | 'extractChat';
}

const LISTENER_FLAG = '__gceMessageListenerRegistered';

if (!(window as unknown as Record<string, unknown>)[LISTENER_FLAG]) {
  (window as unknown as Record<string, unknown>)[LISTENER_FLAG] = true;

  chrome.runtime.onMessage.addListener((msg: ContentMessage, _sender, sendResponse) => {
    if (msg.action === 'getTitle') {
      if (detectActiveSource() === 'ai-mode') {
        const title = getAiModeTitle(document);
        sendResponse({ title, source: 'ai-mode', hasChat: title !== null });
        return true;
      }
      sendResponse({ title: getChatTitle() });
      return true;
    }

    if (msg.action === 'extractChat') {
      extractChat()
        .then((data) => sendResponse(data))
        .catch((err: Error) => sendResponse({ error: err.message, turns: [], images: [] }));
      return true; // async
    }

    return undefined;
  });
}
