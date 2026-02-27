import { chat } from '../core/providers/index';
import { loadSettings, getApiKeyForProvider } from '../core/storage';
import type { ChatRequest, ChatResponseChunk } from '../shared/messages';
import type { ProviderName } from '../shared/constants';

export async function handleChatRequest(
  request: ChatRequest,
  sendResponse: (response: ChatResponseChunk) => void,
): Promise<void> {
  try {
    const settings = await loadSettings();
    const provider = request.provider ?? settings.activeProvider;
    const model = request.model ?? settings.activeModel;
    const apiKey = getApiKeyForProvider(settings, provider as ProviderName);

    if (!apiKey) {
      sendResponse({
        type: 'chat_response_chunk',
        error: `No API key configured for ${provider}. Please set it in the extension settings.`,
        done: true,
      });
      return;
    }

    const result = await chat(
      provider as ProviderName,
      { apiKey, model },
      request.messages,
      request.tools,
      request.systemPrompt,
    );

    sendResponse({
      type: 'chat_response_chunk',
      content: result.content,
      toolCalls: result.toolCalls,
      done: result.done,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error occurred';
    sendResponse({
      type: 'chat_response_chunk',
      error: message,
      done: true,
    });
  }
}
