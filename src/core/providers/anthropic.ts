import { createAnthropic } from '@ai-sdk/anthropic';
import type { ProviderConfig } from './types';

export function createAnthropicModel(config: ProviderConfig) {
  const provider = createAnthropic({ apiKey: config.apiKey });
  return provider(config.model);
}
