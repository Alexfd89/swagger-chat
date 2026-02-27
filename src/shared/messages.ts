import type { ProviderName } from './constants';

export interface ToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  parameters: Record<string, unknown>;
  requiresConfirmation: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolCall?: {
    name: string;
    arguments: Record<string, unknown>;
  };
  toolResult?: {
    status: number;
    statusText: string;
    body: unknown;
    duration: number;
  };
  timestamp: number;
}

export interface ChatRequest {
  type: 'chat_request';
  messages: ChatMessage[];
  tools: ToolDefinition[];
  provider: ProviderName;
  model: string;
  systemPrompt: string;
}

export interface ChatResponseChunk {
  type: 'chat_response_chunk';
  content?: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  }>;
  done: boolean;
  error?: string;
}

export interface ToolResultMessage {
  type: 'tool_result';
  callId: string;
  result: string;
}

export type ExtensionMessage = ChatRequest | ChatResponseChunk | ToolResultMessage;
