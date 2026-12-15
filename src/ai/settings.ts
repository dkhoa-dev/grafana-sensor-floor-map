import pluginJson from '../plugin.json';

/** Which of the LLM app's two model tiers to use; the app maps each to a concrete model. */
export type LlmModel = 'base' | 'large';

export interface AiSettings {
  llmModel: LlmModel;
}

/** Prefixed with the plugin id, so the key cannot collide with another plugin's storage on the same origin. */
export const STORAGE_KEY = `${pluginJson.id}.ai`;
/** Key used up to 0.2.1. Read once and moved to STORAGE_KEY, so users keep their choice. */
export const LEGACY_STORAGE_KEY = 'sensor-floor-map.ai';

export const defaultSettings = (): AiSettings => ({ llmModel: 'large' });

function parseSettings(raw: string): AiSettings {
  try {
    const stored = JSON.parse(raw);
    return stored.llmModel === 'base' || stored.llmModel === 'large'
      ? { llmModel: stored.llmModel }
      : defaultSettings();
  } catch {
    // Not JSON, or JSON null.
    return defaultSettings();
  }
}

/**
 * Leaves only the model choice in storage, under STORAGE_KEY.
 *
 * 0.1.0 stored provider settings and, when asked to remember them, API keys under the old key, and
 * 0.2.2 moved that value to the new key as it was. Rewriting it on read means an upgraded browser
 * stops carrying those keys.
 */
function tidyStorage(current: string | null, legacy: string | null, settings: AiSettings) {
  const clean = JSON.stringify(settings);
  try {
    if (current !== clean) {
      localStorage.setItem(STORAGE_KEY, clean);
    }
    // Only after the write succeeded, so a full storage never loses the choice.
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    const raw = current ?? legacy;
    if (raw !== null && raw !== clean) {
      // The clean value cannot be written. Losing the choice beats keeping a key in storage.
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // Storage is unavailable; nothing more can be done.
      }
    }
  }
}

export function loadSettings(): AiSettings {
  let current: string | null;
  let legacy: string | null;
  try {
    current = localStorage.getItem(STORAGE_KEY);
    legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
  } catch {
    return defaultSettings();
  }
  const raw = current ?? legacy;
  if (raw === null) {
    return defaultSettings();
  }
  const settings = parseSettings(raw);
  tidyStorage(current, legacy, settings);
  return settings;
}

export function saveSettings(settings: AiSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for this editor session only.
  }
}
