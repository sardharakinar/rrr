'use client';

import { useCallback, useSyncExternalStore } from 'react';

interface ClockStore {
  now: number;
  listeners: Set<() => void>;
  timer: number | undefined;
}

const clocks = new Map<number, ClockStore>();

function getClock(intervalMs: number): ClockStore {
  let clock = clocks.get(intervalMs);
  if (!clock) {
    clock = { now: 0, listeners: new Set(), timer: undefined };
    clocks.set(intervalMs, clock);
  }
  return clock;
}

function subscribeToClock(intervalMs: number, listener: () => void): () => void {
  const clock = getClock(intervalMs);
  clock.listeners.add(listener);
  if (clock.timer === undefined) {
    clock.now = Date.now();
    clock.timer = window.setInterval(() => {
      clock.now = Date.now();
      clock.listeners.forEach((notify) => notify());
    }, intervalMs);
  }
  return () => {
    clock.listeners.delete(listener);
    if (clock.listeners.size === 0 && clock.timer !== undefined) {
      window.clearInterval(clock.timer);
      clock.timer = undefined;
    }
  };
}

function readClock(intervalMs: number): number {
  return getClock(intervalMs).now;
}

function noopUnsubscribe(): void {
  return undefined;
}

export function useNow(intervalMs = 1000, enabled = true): number {
  const subscribe = useCallback(
    (listener: () => void) => (enabled ? subscribeToClock(intervalMs, listener) : noopUnsubscribe),
    [enabled, intervalMs],
  );
  const getSnapshot = useCallback(() => readClock(intervalMs), [intervalMs]);
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
