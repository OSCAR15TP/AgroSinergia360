import { createContext, useContext } from 'react';

export interface UserSettings {
  displayName: string;
  language: 'es' | 'en' | 'pt';
  units: 'metric' | 'imperial';
  temperatureUnit: 'celsius' | 'fahrenheit';
  notifications: {
    weatherAlerts: boolean;
    fungalRisk: boolean;
    events: boolean;
  };
  theme: 'light' | 'dark' | 'auto';
}

export const SETTINGS_KEY = 'agro360_user_settings';

export const defaultSettings: UserSettings = {
  displayName: '',
  language: 'es',
  units: 'metric',
  temperatureUnit: 'celsius',
  notifications: {
    weatherAlerts: true,
    fungalRisk: true,
    events: true,
  },
  theme: 'light',
};

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...defaultSettings,
      ...parsed,
      notifications: {
        ...defaultSettings.notifications,
        ...(parsed.notifications ?? {}),
      },
    };
  } catch {
    return defaultSettings;
  }
}

export interface SettingsContextValue {
  settings: UserSettings;
  resolvedTheme: 'light' | 'dark';
  updateSettings: (partial: Partial<UserSettings>) => void;
  updateNotificationSetting: (key: keyof UserSettings['notifications'], value: boolean) => void;
  resetSettings: () => void;
  toggleDarkTheme: () => void;
  formatTemperature: (celsius: number) => string;
}

const noop = () => {};

export const SettingsContext = createContext<SettingsContextValue>({
  settings: defaultSettings,
  resolvedTheme: 'light',
  updateSettings: noop,
  updateNotificationSetting: noop,
  resetSettings: noop,
  toggleDarkTheme: noop,
  formatTemperature: (celsius: number) => `${Math.round(celsius)}°C`,
});

export function useSettings() {
  return useContext(SettingsContext);
}
