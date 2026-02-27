import { useState, useEffect } from 'react';
import { loadSettings, saveSettings, type StoredSettings } from '../core/storage';
import { PROVIDERS, DEFAULT_MODELS, type ProviderName } from '../shared/constants';

const PROVIDER_OPTIONS: { value: ProviderName; label: string }[] = [
  { value: PROVIDERS.OPENAI, label: 'OpenAI' },
  { value: PROVIDERS.ANTHROPIC, label: 'Anthropic' },
  { value: PROVIDERS.GEMINI, label: 'Google Gemini' },
];

const MODEL_OPTIONS: Record<ProviderName, string[]> = {
  openai: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini', 'gpt-4.1-nano'],
  anthropic: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022'],
  gemini: ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-2.5-pro-preview-05-06'],
};

export function Popup() {
  const [settings, setSettings] = useState<StoredSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  if (!settings) return null;

  const handleProviderChange = (provider: ProviderName) => {
    setSettings({
      ...settings,
      activeProvider: provider,
      activeModel: DEFAULT_MODELS[provider],
    });
  };

  const handleSave = async () => {
    setSaving(true);
    await saveSettings(settings);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="popup">
      <div className="popup-header">
        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" />
        </svg>
        <h1>Swagger Chat</h1>
        <span>v0.1.0</span>
      </div>

      <div className="section">
        <div className="section-title">AI Provider</div>
        <div className="field">
          <label>Provider</label>
          <select
            value={settings.activeProvider}
            onChange={(e) => handleProviderChange(e.target.value as ProviderName)}
          >
            {PROVIDER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Model</label>
          <select
            value={settings.activeModel}
            onChange={(e) => setSettings({ ...settings, activeModel: e.target.value })}
          >
            {MODEL_OPTIONS[settings.activeProvider].map((model) => (
              <option key={model} value={model}>{model}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="section">
        <div className="section-title">API Keys</div>
        <div className="field">
          <label>OpenAI API Key</label>
          <input
            type="password"
            value={settings.openaiApiKey}
            onChange={(e) => setSettings({ ...settings, openaiApiKey: e.target.value })}
            placeholder="sk-..."
          />
        </div>
        <div className="field">
          <label>Anthropic API Key</label>
          <input
            type="password"
            value={settings.anthropicApiKey}
            onChange={(e) => setSettings({ ...settings, anthropicApiKey: e.target.value })}
            placeholder="sk-ant-..."
          />
        </div>
        <div className="field">
          <label>Google Gemini API Key</label>
          <input
            type="password"
            value={settings.geminiApiKey}
            onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
            placeholder="AIza..."
          />
        </div>
      </div>

      <div className="section">
        <div className="section-title">Preferences</div>
        <div className="toggle-row">
          <span>Auto-execute GET requests</span>
          <label className="toggle">
            <input
              type="checkbox"
              checked={settings.autoExecuteGet}
              onChange={(e) => setSettings({ ...settings, autoExecuteGet: e.target.checked })}
            />
            <span className="toggle-slider" />
          </label>
        </div>
        <div className="field" style={{ marginTop: '12px' }}>
          <label>Base URL Override</label>
          <input
            type="text"
            value={settings.baseUrlOverride}
            onChange={(e) => setSettings({ ...settings, baseUrlOverride: e.target.value })}
            placeholder="https://api.example.com (optional)"
          />
        </div>
      </div>

      <button className="save-btn" onClick={handleSave} disabled={saving}>
        {saving ? 'Saving...' : 'Save Settings'}
      </button>
      {saved && <div className="save-status">Settings saved!</div>}
    </div>
  );
}
