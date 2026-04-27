"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type SetValue<T> = T | ((prev: T) => T);

export interface UseLocalStorageOptions<T> {
  /** Type guard. Rejected values fall back to initialValue. */
  validate?: (value: unknown) => value is T;
  /** Called when getItem throws (SecurityError) or JSON.parse/validate fails. */
  onParseError?: (raw: string, err: unknown) => void;
  /** Called when localStorage.setItem throws (quota / Safari private mode). */
  onWriteError?: (err: unknown) => void;
}

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  options: UseLocalStorageOptions<T> = {},
): [T, (value: SetValue<T>) => void, boolean] {
  const { validate, onParseError, onWriteError } = options;

  const [value, setValue] = useState<T>(initialValue);
  const [hydrated, setHydrated] = useState(false);

  // Refs avoid stale closures without re-subscribing effects on every render.
  // Key is intentionally stable; callers should remount the hook if key changes.
  const keyRef = useRef(key);
  const initialRef = useRef(initialValue);
  const validateRef = useRef(validate);
  const onParseErrorRef = useRef(onParseError);
  const onWriteErrorRef = useRef(onWriteError);
  keyRef.current = key;
  validateRef.current = validate;
  onParseErrorRef.current = onParseError;
  onWriteErrorRef.current = onWriteError;

  // R2: Track whether the caller wrote before hydration. If so, skip the
  // hydration read to prevent it from clobbering the in-flight write.
  const hasWrittenRef = useRef(false);

  const parseRaw = useCallback((raw: string | null): T | undefined => {
    if (raw === null) return undefined;
    try {
      const parsed: unknown = JSON.parse(raw);
      const guard = validateRef.current;
      if (guard && !guard(parsed)) {
        onParseErrorRef.current?.(raw, new Error("validate rejected"));
        return undefined;
      }
      return parsed as T;
    } catch (err) {
      onParseErrorRef.current?.(raw, err);
      return undefined;
    }
  }, []);

  // Hydrate once on mount.
  // R1: getItem is wrapped in try/catch — Safari private mode and enterprise
  //     policies can throw SecurityError here, crashing the whole page.
  // R2: Skip hydration if a write already happened to avoid clobbering it.
  useEffect(() => {
    if (hasWrittenRef.current) {
      // A write raced ahead of hydration; preserve it and mark hydrated.
      setHydrated(true);
      return;
    }
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(keyRef.current);
    } catch (err) {
      onParseErrorRef.current?.("", err);
      setHydrated(true);
      return;
    }
    const parsed = parseRaw(raw);
    if (parsed !== undefined) setValue(parsed);
    setHydrated(true);
  }, [parseRaw]);

  // Cross-tab sync: storage event only fires in OTHER tabs.
  useEffect(() => {
    function handler(e: StorageEvent) {
      // e.key === null when localStorage.clear() is called.
      if (e.key !== null && e.key !== keyRef.current) return;
      if (e.newValue === null) {
        setValue(initialRef.current);
        return;
      }
      const parsed = parseRaw(e.newValue);
      if (parsed !== undefined) setValue(parsed);
    }
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [parseRaw]);

  const update = useCallback((next: SetValue<T>) => {
    // Mark written before setState so the hydration effect can detect it.
    hasWrittenRef.current = true;
    setValue((prev) => {
      const resolved =
        typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      try {
        window.localStorage.setItem(
          keyRef.current,
          JSON.stringify(resolved),
        );
      } catch (err) {
        onWriteErrorRef.current?.(err);
      }
      return resolved;
    });
  }, []);

  return [value, update, hydrated];
}
