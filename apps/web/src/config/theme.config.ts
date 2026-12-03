export interface ThemeColors {
  background: string;
  foreground: string;
  primary: string;
  primaryHover: string;
  secondary: string;
  accent: string;
  card: string;
  cardHover: string;
  muted: string;
  border: string;
  success: string;
  warning: string;
  danger: string;
  dangerText: string;
  input: string;
  inputBorder: string;
}

export interface ThemeDefinition {
  name: string;
  colorScheme: 'dark' | 'light';
  colors: ThemeColors;
}

export const themes = {
  midnightNeon: {
    name: 'Midnight Neon',
    colorScheme: 'dark',
    colors: {
      background: '#090D18',
      foreground: '#FFFFFF',
      primary: '#7C3AED',
      primaryHover: '#6D28D9',
      secondary: '#A78BFA',
      accent: '#22D3EE',
      card: '#171E31',
      cardHover: '#202A40',
      muted: '#94A3B8',
      border: '#293449',
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
      dangerText: '#F87171',
      input: '#111827',
      inputBorder: '#334155',
    },
  },
} as const satisfies Record<string, ThemeDefinition>;

export type ThemeKey = keyof typeof themes;

export const activeThemeKey: ThemeKey = 'midnightNeon';

export const activeTheme: ThemeDefinition = themes[activeThemeKey];
