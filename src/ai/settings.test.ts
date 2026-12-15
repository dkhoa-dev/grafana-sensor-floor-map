import pluginJson from '../plugin.json';
import { LEGACY_STORAGE_KEY, loadSettings, saveSettings, STORAGE_KEY } from './settings';

describe('AI settings storage', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  it('stores the choice under a key namespaced with the plugin id', () => {
    expect(STORAGE_KEY).toBe(`${pluginJson.id}.ai`);
    saveSettings({ llmModel: 'base' });
    expect(localStorage.getItem('dkhoa-sensorfloormap-panel.ai')).toBe('{"llmModel":"base"}');
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    expect(loadSettings()).toEqual({ llmModel: 'base' });
  });

  it('moves a choice saved under the old key to the new key', () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, '{"llmModel":"base"}');

    expect(loadSettings()).toEqual({ llmModel: 'base' });
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"llmModel":"base"}');
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    // Still there on the next read, now from the new key.
    expect(loadSettings()).toEqual({ llmModel: 'base' });
  });

  it('prefers the new key over a leftover old one', () => {
    localStorage.setItem(STORAGE_KEY, '{"llmModel":"large"}');
    localStorage.setItem(LEGACY_STORAGE_KEY, '{"llmModel":"base"}');
    expect(loadSettings()).toEqual({ llmModel: 'large' });
  });

  it('keeps the old key when the new one cannot be written', () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, '{"llmModel":"base"}');
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    expect(loadSettings()).toEqual({ llmModel: 'base' });
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBe('{"llmModel":"base"}');
  });

  it('falls back to the default for missing or invalid values', () => {
    expect(loadSettings()).toEqual({ llmModel: 'large' });
    // Reading nothing writes nothing.
    expect(localStorage.length).toBe(0);
    localStorage.setItem(LEGACY_STORAGE_KEY, 'not json');
    expect(loadSettings()).toEqual({ llmModel: 'large' });
  });

  describe('values saved by 0.1.0', () => {
    // 0.1.0 kept provider settings and, with "remember" on, API keys in this shape.
    const v010 = JSON.stringify({
      provider: 'openai',
      anthropicModel: 'claude-model',
      foundryResource: 'my-resource',
      foundryModel: 'claude-model',
      openAiPreset: 'custom',
      openAiBaseUrl: 'https://llm.example.test/v1',
      openAiModel: 'some-model',
      llmModel: 'base',
      remember: true,
      keys: { anthropic: 'sk-ant-test-key', openai: 'sk-test-key' },
    });

    it('moves only the model choice from the old key, dropping API keys', () => {
      localStorage.setItem(LEGACY_STORAGE_KEY, v010);

      expect(loadSettings()).toEqual({ llmModel: 'base' });
      expect(localStorage.getItem(STORAGE_KEY)).toBe('{"llmModel":"base"}');
      expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    });

    it('rewrites a value 0.2.2 moved to the new key as it was', () => {
      localStorage.setItem(STORAGE_KEY, v010);

      expect(loadSettings()).toEqual({ llmModel: 'base' });
      expect(localStorage.getItem(STORAGE_KEY)).toBe('{"llmModel":"base"}');
    });

    it('removes a leftover old key that the new key overrides', () => {
      localStorage.setItem(STORAGE_KEY, '{"llmModel":"large"}');
      localStorage.setItem(LEGACY_STORAGE_KEY, v010);

      expect(loadSettings()).toEqual({ llmModel: 'large' });
      expect(localStorage.getItem(STORAGE_KEY)).toBe('{"llmModel":"large"}');
      expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    });

    it('drops a value with keys when the clean value cannot be written', () => {
      localStorage.setItem(STORAGE_KEY, v010);
      localStorage.setItem(LEGACY_STORAGE_KEY, v010);
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
      });

      expect(loadSettings()).toEqual({ llmModel: 'base' });
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
      expect(localStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    });
  });

  it.each([
    'not json',
    '{"llmModel":"base", "keys":',
    'null',
    '"base"',
    '42',
    'true',
    '[]',
    '["base"]',
    '{"llmModel":"huge"}',
  ])('uses the default for a stored %s without throwing, and stores only the model choice', (raw) => {
    localStorage.setItem(STORAGE_KEY, raw);

    expect(() => loadSettings()).not.toThrow();
    expect(loadSettings()).toEqual({ llmModel: 'large' });
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"llmModel":"large"}');
  });

  it('uses the default when storage cannot be read', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    expect(loadSettings()).toEqual({ llmModel: 'large' });
  });
});
