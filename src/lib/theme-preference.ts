import { Appearance } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';

export function parseThemePreference(value: string | null): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function applyThemePreference(pref: ThemePreference) {
  // 'unspecified' hands control back to the OS setting.
  Appearance.setColorScheme(pref === 'system' ? 'unspecified' : pref);
}
