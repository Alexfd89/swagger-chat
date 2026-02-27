import { generateText, jsonSchema, tool } from 'ai';
import type { LanguageModel } from 'ai';
import { PROVIDERS, type ProviderName } from '../../shared/constants';
import type { ToolDefinition, ChatMessage } from '../../shared/messages';
import type { ProviderConfig, AIChatResponse } from './types';
import { createOpenAIModel } from './openai';
import { createAnthropicModel } from './anthropic';
import { createGeminiModel } from './gemini';

function getModel(provider: ProviderName, config: ProviderConfig): LanguageModel {
  switch (provider) {
    case PROVIDERS.OPENAI: return createOpenAIModel(config);
    case PROVIDERS.ANTHROPIC: return createAnthropicModel(config);
    case PROVIDERS.GEMINI: return createGeminiModel(config);
    default: throw new Error(`Unknown provider: ${provider}`);
  }
}

function convertMessagesToAIFormat(messages: ChatMessage[]) {
  const result: Array<{ role: 'user' | 'assistant'; content: string }> = [];

  for (const msg of messages) {
    if (msg.role === 'user') {
      result.push({ role: 'user', content: msg.content });
    } else if (msg.role === 'assistant' && msg.content) {
      result.push({ role: 'assistant', content: msg.content });
    } else if (msg.role === 'tool' && msg.content) {
      result.push({ role: 'user', content: `[Tool result]: ${msg.content}` });
    }
  }

  return result;
}

function convertToolsToAIFormat(tools: ToolDefinition[]) {
  const toolSet: Record<string, ReturnType<typeof tool>> = {};

  for (const t of tools) {
    const paramsCopy = { ...t.parameters };
    delete paramsCopy['additionalProperties'];

    toolSet[t.name] = tool({
      description: t.description,
      inputSchema: jsonSchema(paramsCopy as Parameters<typeof jsonSchema>[0]),
    });
  }

  return toolSet;
}

export async function chat(
  provider: ProviderName,
  config: ProviderConfig,
  messages: ChatMessage[],
  tools: ToolDefinition[],
  systemPrompt: string,
): Promise<AIChatResponse> {
  const model = getModel(provider, config);
  const aiMessages = convertMessagesToAIFormat(messages);
  const aiTools = convertToolsToAIFormat(tools);

  const result = await generateText({
    model,
    system: systemPrompt,
    messages: aiMessages,
    tools: aiTools,
    maxRetries: 1,
  });

  const toolCalls = result.toolCalls?.map((tc) => ({
    id: crypto.randomUUID(),
    name: tc.toolName,
    arguments: (tc as unknown as { input: Record<string, unknown> }).input ?? {},
  }));

  return {
    content: result.text || undefined,
    toolCalls: toolCalls && toolCalls.length > 0 ? toolCalls : undefined,
    done: !toolCalls || toolCalls.length === 0,
  };
}
