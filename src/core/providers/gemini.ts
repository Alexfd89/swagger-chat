import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { ProviderConfig } from './types';

export function createGeminiModel(config: ProviderConfig) {
  const provider = createGoogleGenerativeAI({ apiKey: config.apiKey });
  return provider(config.model);
}
