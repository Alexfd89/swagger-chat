export const STORAGE_KEYS = {
  OPENAI_API_KEY: 'openai_api_key',
  ANTHROPIC_API_KEY: 'anthropic_api_key',
  GEMINI_API_KEY: 'gemini_api_key',
  ACTIVE_PROVIDER: 'active_provider',
  ACTIVE_MODEL: 'active_model',
  AUTO_EXECUTE_GET: 'auto_execute_get',
  BASE_URL_OVERRIDE: 'base_url_override',
} as const;

export const PROVIDERS = {
  OPENAI: 'openai',
  ANTHROPIC: 'anthropic',
  GEMINI: 'gemini',
} as const;

export type ProviderName = (typeof PROVIDERS)[keyof typeof PROVIDERS];

export const DEFAULT_MODELS: Record<ProviderName, string> = {
  openai: 'gpt-4o',
  anthropic: 'claude-sonnet-4-20250514',
  gemini: 'gemini-2.0-flash',
};

export const MAX_RESPONSE_LENGTH = 4000;
export const MAX_TOOL_CALLS_PER_TURN = 10;
