import type { ToolDefinition, ChatMessage } from '../../shared/messages';

export interface ProviderConfig {
  apiKey: string;
  model: string;
}

export interface AIChatRequest {
  messages: ChatMessage[];
  tools: ToolDefinition[];
  systemPrompt: string;
  config: ProviderConfig;
}

export interface AIToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface AIChatResponse {
  content?: string;
  toolCalls?: AIToolCall[];
  done: boolean;
}
