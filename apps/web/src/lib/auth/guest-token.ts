import { authApi } from '@/lib/api/auth.api';

const STORAGE_KEY = 'sc.guestToken';
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

interface StoredGuestToken {
  token: string;
  expiresAt: string;
}

function readStored(): StoredGuestToken | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredGuestToken>;
    if (typeof parsed.token !== 'string' || typeof parsed.expiresAt !== 'string') {
      return null;
    }
    return { token: parsed.token, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

function store(value: StoredGuestToken): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    return;
  }
}

let pending: Promise<string> | null = null;

export function getGuestToken(): Promise<string> {
  const stored = readStored();
  if (stored && Date.parse(stored.expiresAt) - Date.now() > REFRESH_MARGIN_MS) {
    return Promise.resolve(stored.token);
  }
  pending ??= authApi
    .guestToken()
    .then((result) => {
      store({ token: result.guestToken, expiresAt: result.expiresAt });
      return result.guestToken;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

export function clearGuestToken(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}
