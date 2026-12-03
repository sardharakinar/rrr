import type { ThemeColors, ThemeDefinition } from '@/config/theme.config';

export const THEME_VARIABLE_PREFIX = '--sc-';

function toKebabCase(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

export function themeVariableName(token: keyof ThemeColors): string {
  return `${THEME_VARIABLE_PREFIX}${toKebabCase(token)}`;
}

export function buildCssVariables(theme: ThemeDefinition, selector = ':root'): string {
  const declarations = (Object.keys(theme.colors) as Array<keyof ThemeColors>)
    .map((token) => `${themeVariableName(token)}:${theme.colors[token]};`)
    .join('');
  return `${selector}{color-scheme:${theme.colorScheme};${declarations}}`;
}
