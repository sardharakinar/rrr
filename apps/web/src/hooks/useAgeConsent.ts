'use client';

import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'sc.ageConfirmed';
const listeners = new Set<() => void>();
let confirmedInMemory = false;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): boolean {
  if (confirmedInMemory) {
    return true;
  }
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function persistConsent(): boolean {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, 'true');
    return true;
  } catch {
    return false;
  }
}

function getServerSnapshot(): boolean {
  return false;
}

export function useAgeConsent(): { confirmed: boolean; confirm: () => void } {
  const confirmed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const confirm = useCallback(() => {
    confirmedInMemory = true;
    persistConsent();
    listeners.forEach((listener) => listener());
  }, []);

  return { confirmed, confirm };
}
