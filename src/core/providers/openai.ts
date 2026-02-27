import { createOpenAI } from '@ai-sdk/openai';
import type { ProviderConfig } from './types';

export function createOpenAIModel(config: ProviderConfig) {
  const provider = createOpenAI({ apiKey: config.apiKey });
  return provider(config.model);
}
