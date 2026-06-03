export const SETTINGS_STORAGE_KEY = 'petlacalli.settings.v1';

export type ClientSettings = {
  darkMode?: boolean;
  sidebarOpen?: boolean;
  selectedCollectionId?: string | null;
};

export function loadClientSettings(): ClientSettings {
  try {
    const rawValue = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!rawValue) {
      return {};
    }

    return JSON.parse(rawValue) as ClientSettings;
  } catch {
    return {};
  }
}

export function saveClientSettings(settings: ClientSettings) {
  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}
