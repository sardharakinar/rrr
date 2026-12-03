const UNKNOWN_LABEL = 'Unknown';

let displayNames: Intl.DisplayNames | null = null;

function getDisplayNames(): Intl.DisplayNames {
  displayNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
  return displayNames;
}

export function isCountryCode(code: string | null | undefined): code is string {
  return typeof code === 'string' && /^[A-Z]{2}$/.test(code);
}

export function countryName(code: string | null | undefined): string {
  if (!isCountryCode(code)) {
    return UNKNOWN_LABEL;
  }
  try {
    return getDisplayNames().of(code) ?? code;
  } catch {
    return code;
  }
}
