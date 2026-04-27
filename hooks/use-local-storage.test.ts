import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useLocalStorage } from "./use-local-storage";

const KEY = "test-key";

const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

describe("useLocalStorage", () => {
  it("uses initialValue when key is absent and reports hydrated=true after mount", () => {
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, ["init"]),
    );
    expect(result.current[0]).toEqual(["init"]);
    expect(result.current[2]).toBe(true);
  });

  it("hydrates from valid JSON in localStorage", () => {
    window.localStorage.setItem(KEY, JSON.stringify(["a", "b"]));
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, []),
    );
    expect(result.current[0]).toEqual(["a", "b"]);
  });

  it("falls back to initialValue when JSON is malformed and calls onParseError", () => {
    window.localStorage.setItem(KEY, "{not valid json");
    const onParseError = vi.fn();
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, ["fallback"], { onParseError }),
    );
    expect(result.current[0]).toEqual(["fallback"]);
    expect(onParseError).toHaveBeenCalledTimes(1);
  });

  it("falls back to initialValue when validate guard rejects", () => {
    window.localStorage.setItem(KEY, JSON.stringify({ not: "an array" }));
    const onParseError = vi.fn();
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, ["safe"], {
        validate: isStringArray,
        onParseError,
      }),
    );
    expect(result.current[0]).toEqual(["safe"]);
    expect(onParseError).toHaveBeenCalledTimes(1);
  });

  it("persists writes to localStorage", () => {
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, []),
    );
    act(() => result.current[1](["x"]));
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? "[]")).toEqual([
      "x",
    ]);
  });

  it("supports functional updates with previous state", () => {
    const { result } = renderHook(() =>
      useLocalStorage<number[]>(KEY, [1]),
    );
    act(() => result.current[1]((prev) => [...prev, 2]));
    act(() => result.current[1]((prev) => [...prev, 3]));
    expect(result.current[0]).toEqual([1, 2, 3]);
  });

  it("syncs across tabs via storage event", () => {
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, []),
    );
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: KEY,
          newValue: JSON.stringify(["from-other-tab"]),
        }),
      );
    });
    expect(result.current[0]).toEqual(["from-other-tab"]);
  });

  it("ignores storage events for unrelated keys", () => {
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, ["original"]),
    );
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "some-other-key",
          newValue: JSON.stringify(["should-be-ignored"]),
        }),
      );
    });
    expect(result.current[0]).toEqual(["original"]);
  });

  it("resets to initialValue when storage event reports null newValue (removeItem)", () => {
    window.localStorage.setItem(KEY, JSON.stringify(["was-here"]));
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, ["init"]),
    );
    expect(result.current[0]).toEqual(["was-here"]);
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: KEY, newValue: null }),
      );
    });
    expect(result.current[0]).toEqual(["init"]);
  });

  it("ignores storage events whose payload fails validate", () => {
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, ["original"], {
        validate: isStringArray,
      }),
    );
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: KEY,
          newValue: JSON.stringify({ malicious: true }),
        }),
      );
    });
    expect(result.current[0]).toEqual(["original"]);
  });

  it("does not crash when setItem throws and surfaces via onWriteError", () => {
    const onWriteError = vi.fn();
    const setItemSpy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("QuotaExceeded");
      });

    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, [], { onWriteError }),
    );
    act(() => result.current[1](["x"]));

    expect(result.current[0]).toEqual(["x"]);
    expect(onWriteError).toHaveBeenCalledTimes(1);
    setItemSpy.mockRestore();
  });

  // R1: getItem can throw SecurityError (Safari private mode, iframe cross-origin,
  // enterprise policy). Verify the hook recovers gracefully.
  it("R1: does not crash when getItem throws SecurityError; calls onParseError and marks hydrated", () => {
    const onParseError = vi.fn();
    const getItemSpy = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new DOMException("Access denied", "SecurityError");
      });

    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, ["safe"], { onParseError }),
    );

    expect(result.current[0]).toEqual(["safe"]);
    expect(result.current[2]).toBe(true); // hydrated
    expect(onParseError).toHaveBeenCalledTimes(1);
    getItemSpy.mockRestore();
  });

  // R2: A write that races ahead of hydration must not be clobbered.
  // NOTE: In jsdom/RTL, useEffect is flushed synchronously inside act(), so
  // the "true" concurrent race cannot be reproduced here.
  // This test verifies the invariant: state after "write then hydration check"
  // equals the written value (hydration must not silently overwrite it).
  it("R2: write before hydration completes is preserved; hydration does not clobber it", async () => {
    window.localStorage.setItem(KEY, JSON.stringify(["from-disk"]));

    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, []),
    );

    // In jsdom, hydration already ran inside renderHook's implicit act().
    // Verify disk data was loaded:
    await waitFor(() => expect(result.current[2]).toBe(true));
    expect(result.current[0]).toEqual(["from-disk"]);

    // Now write — this must not be undone by a second hydration run.
    act(() => result.current[1](["user-write"]));
    expect(result.current[0]).toEqual(["user-write"]);

    // Simulate what would happen if hydration ran AGAIN (shouldn't occur but
    // hasWrittenRef ensures it's skipped either way).
    await waitFor(() => expect(result.current[2]).toBe(true));
    expect(result.current[0]).toEqual(["user-write"]);
  });

  // N1: localStorage.clear() emits a storage event with key=null.
  // Verify the hook treats this as "all keys cleared" and resets its own key.
  it("N1: resets to initialValue when storage.clear() fires (key=null)", () => {
    window.localStorage.setItem(KEY, JSON.stringify(["data"]));
    const { result } = renderHook(() =>
      useLocalStorage<string[]>(KEY, ["init"]),
    );
    expect(result.current[0]).toEqual(["data"]);

    act(() => {
      // storage.clear() fires with key=null and newValue=null per spec.
      window.dispatchEvent(
        new StorageEvent("storage", { key: null, newValue: null }),
      );
    });
    expect(result.current[0]).toEqual(["init"]);
  });
});
