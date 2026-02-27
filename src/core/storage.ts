import { STORAGE_KEYS, PROVIDERS, DEFAULT_MODELS, type ProviderName } from '../shared/constants';

export interface StoredSettings {
  openaiApiKey: string;
  anthropicApiKey: string;
  geminiApiKey: string;
  activeProvider: ProviderName;
  activeModel: string;
  autoExecuteGet: boolean;
  baseUrlOverride: string;
}

const DEFAULTS: StoredSettings = {
  openaiApiKey: '',
  anthropicApiKey: '',
  geminiApiKey: '',
  activeProvider: PROVIDERS.OPENAI,
  activeModel: DEFAULT_MODELS.openai,
  autoExecuteGet: true,
  baseUrlOverride: '',
};

export async function loadSettings(): Promise<StoredSettings> {
  const result = await chrome.storage.local.get([
    STORAGE_KEYS.OPENAI_API_KEY,
    STORAGE_KEYS.ANTHROPIC_API_KEY,
    STORAGE_KEYS.GEMINI_API_KEY,
    STORAGE_KEYS.ACTIVE_PROVIDER,
    STORAGE_KEYS.ACTIVE_MODEL,
    STORAGE_KEYS.AUTO_EXECUTE_GET,
    STORAGE_KEYS.BASE_URL_OVERRIDE,
  ]);

  return {
    openaiApiKey: (result[STORAGE_KEYS.OPENAI_API_KEY] as string | undefined) ?? DEFAULTS.openaiApiKey,
    anthropicApiKey: (result[STORAGE_KEYS.ANTHROPIC_API_KEY] as string | undefined) ?? DEFAULTS.anthropicApiKey,
    geminiApiKey: (result[STORAGE_KEYS.GEMINI_API_KEY] as string | undefined) ?? DEFAULTS.geminiApiKey,
    activeProvider: (result[STORAGE_KEYS.ACTIVE_PROVIDER] as ProviderName | undefined) ?? DEFAULTS.activeProvider,
    activeModel: (result[STORAGE_KEYS.ACTIVE_MODEL] as string | undefined) ?? DEFAULTS.activeModel,
    autoExecuteGet: (result[STORAGE_KEYS.AUTO_EXECUTE_GET] as boolean | undefined) ?? DEFAULTS.autoExecuteGet,
    baseUrlOverride: (result[STORAGE_KEYS.BASE_URL_OVERRIDE] as string | undefined) ?? DEFAULTS.baseUrlOverride,
  };
}

export async function saveSettings(settings: Partial<StoredSettings>): Promise<void> {
  const data: Record<string, unknown> = {};

  if (settings.openaiApiKey !== undefined) data[STORAGE_KEYS.OPENAI_API_KEY] = settings.openaiApiKey;
  if (settings.anthropicApiKey !== undefined) data[STORAGE_KEYS.ANTHROPIC_API_KEY] = settings.anthropicApiKey;
  if (settings.geminiApiKey !== undefined) data[STORAGE_KEYS.GEMINI_API_KEY] = settings.geminiApiKey;
  if (settings.activeProvider !== undefined) data[STORAGE_KEYS.ACTIVE_PROVIDER] = settings.activeProvider;
  if (settings.activeModel !== undefined) data[STORAGE_KEYS.ACTIVE_MODEL] = settings.activeModel;
  if (settings.autoExecuteGet !== undefined) data[STORAGE_KEYS.AUTO_EXECUTE_GET] = settings.autoExecuteGet;
  if (settings.baseUrlOverride !== undefined) data[STORAGE_KEYS.BASE_URL_OVERRIDE] = settings.baseUrlOverride;

  await chrome.storage.local.set(data);
}

export function getApiKeyForProvider(settings: StoredSettings, provider: ProviderName): string {
  switch (provider) {
    case PROVIDERS.OPENAI: return settings.openaiApiKey;
    case PROVIDERS.ANTHROPIC: return settings.anthropicApiKey;
    case PROVIDERS.GEMINI: return settings.geminiApiKey;
  }
}
