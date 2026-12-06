"use client";

import * as React from "react";

const listeners = new Set<() => void>();
const memoryFallback = new Map<string, string>();
const parsedCache = new Map<string, { raw: string; value: unknown }>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = () => listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLocalStorageState<T>(
  key: string,
  defaultValue: T,
  parse: (raw: unknown) => T
): [T, (updater: (prev: T) => T) => void] {
  const defaultRaw = React.useMemo(() => JSON.stringify(defaultValue), [defaultValue]);

  const getSnapshot = React.useCallback((): T => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      raw = memoryFallback.get(key) ?? null;
    }

    const effectiveRaw = raw ?? defaultRaw;
    const cached = parsedCache.get(key);
    if (cached && cached.raw === effectiveRaw) {
      return cached.value as T;
    }

    try {
      const parsedJson: unknown = JSON.parse(effectiveRaw);
      const result = parse(parsedJson);
      parsedCache.set(key, { raw: effectiveRaw, value: result });
      return result;
    } catch {
      parsedCache.set(key, { raw: effectiveRaw, value: defaultValue });
      return defaultValue;
    }
  }, [key, defaultRaw, defaultValue, parse]);

  const getServerSnapshot = React.useCallback(() => defaultValue, [defaultValue]);

  const value = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = React.useCallback(
    (updater: (prev: T) => T) => {
      const current = getSnapshot();
      const next = updater(current);
      const serialized = JSON.stringify(next);
      memoryFallback.set(key, serialized);
      try {
        window.localStorage.setItem(key, serialized);
      } catch {
        // Ignore storage quota / privacy mode errors
      }
      parsedCache.set(key, { raw: serialized, value: next });
      emitChange();
    },
    [key, getSnapshot]
  );

  return [value, setValue];
}

const parseStringArray = (raw: unknown): string[] =>
  Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];

export function useLocalStorageList(
  key: string,
  defaultValue: readonly string[]
): [string[], (updater: (prev: string[]) => string[]) => void] {
  return useLocalStorageState<string[]>(key, defaultValue as string[], parseStringArray);
}
