import { useState, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import {
  SettingsContext,
  SETTINGS_KEY,
  defaultSettings,
  loadSettings,
  type UserSettings,
} from '@/hooks/useSettings';

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<UserSettings>(loadSettings);
  const [systemDark, setSystemDark] = useState<boolean>(getSystemDark);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    setSystemDark(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'dark' || (settings.theme === 'auto' && systemDark) ? 'dark' : 'light';

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = settings.language;
  }, [resolvedTheme, settings.language]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // storage full
    }
  }, [settings]);

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const updateNotificationSetting = useCallback((key: keyof UserSettings['notifications'], value: boolean) => {
    setSettings((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, [key]: value },
    }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(defaultSettings);
  }, []);

  const toggleDarkTheme = useCallback(() => {
    setSettings((prev) => {
      const currentIsDark = prev.theme === 'dark' || (prev.theme === 'auto' && getSystemDark());
      return { ...prev, theme: currentIsDark ? 'light' : 'dark' };
    });
  }, []);

  const formatTemperature = useCallback(
    (celsius: number): string => {
      if (settings.temperatureUnit === 'fahrenheit') {
        return `${Math.round((celsius * 9) / 5 + 32)}°F`;
      }
      return `${Math.round(celsius)}°C`;
    },
    [settings.temperatureUnit],
  );

  const value = useMemo(
    () => ({
      settings,
      resolvedTheme,
      updateSettings,
      updateNotificationSetting,
      resetSettings,
      toggleDarkTheme,
      formatTemperature,
    }),
    [settings, resolvedTheme, updateSettings, updateNotificationSetting, resetSettings, toggleDarkTheme, formatTemperature],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
