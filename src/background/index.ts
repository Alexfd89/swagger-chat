import { handleChatRequest } from './ai-handler';
import type { ChatRequest, ChatResponseChunk } from '../shared/messages';

chrome.runtime.onMessage.addListener(
  (message: ChatRequest, _sender, sendResponse: (response: ChatResponseChunk) => void) => {
    if (message.type === 'chat_request') {
      handleChatRequest(message, sendResponse);
      return true; // keep the message channel open for async response
    }
    return false;
  }
);
