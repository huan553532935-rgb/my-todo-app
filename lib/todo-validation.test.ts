import { describe, expect, it } from "vitest";

import {
  MAX_TODO_LENGTH,
  createId,
  isTodo,
  isTodoArray,
} from "./todo-validation";

describe("isTodo", () => {
  const valid = {
    id: "abc",
    text: "buy milk",
    completed: false,
    createdAt: 1_000_000,
  };

  it("accepts a valid Todo", () => {
    expect(isTodo(valid)).toBe(true);
  });

  it("rejects null / primitives / arrays", () => {
    expect(isTodo(null)).toBe(false);
    expect(isTodo("string")).toBe(false);
    expect(isTodo(42)).toBe(false);
    expect(isTodo([])).toBe(false);
  });

  it("rejects when id is not a string", () => {
    expect(isTodo({ ...valid, id: 1 })).toBe(false);
  });

  it("rejects when completed is not a boolean", () => {
    expect(isTodo({ ...valid, completed: 1 })).toBe(false);
  });

  // R3: typeof NaN === "number" but Number.isFinite(NaN) === false
  it("R3: rejects NaN createdAt", () => {
    expect(isTodo({ ...valid, createdAt: NaN })).toBe(false);
  });

  it("R3: rejects Infinity createdAt", () => {
    expect(isTodo({ ...valid, createdAt: Infinity })).toBe(false);
  });

  // R3: Prevent DOS payloads from bloating localStorage parsing
  it("R3: rejects text longer than MAX_TODO_LENGTH", () => {
    expect(isTodo({ ...valid, text: "x".repeat(MAX_TODO_LENGTH + 1) })).toBe(
      false,
    );
  });

  it("accepts text exactly at MAX_TODO_LENGTH", () => {
    expect(isTodo({ ...valid, text: "x".repeat(MAX_TODO_LENGTH) })).toBe(true);
  });
});

describe("isTodoArray", () => {
  it("accepts empty array", () => {
    expect(isTodoArray([])).toBe(true);
  });

  it("rejects array with one invalid item", () => {
    expect(
      isTodoArray([{ id: "a", text: "ok", completed: false, createdAt: 1 }, { bad: true }]),
    ).toBe(false);
  });
});

describe("createId", () => {
  // R7: Happy path — crypto.randomUUID available (jsdom ships with it)
  it("returns a valid UUID string when crypto.randomUUID is available", () => {
    const id = createId();
    expect(typeof id).toBe("string");
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  // R7: Degraded path — fallback string must be non-empty and unique-ish
  it("R7: returns a non-empty fallback string when crypto.randomUUID is unavailable", () => {
    const original = crypto.randomUUID;
    // @ts-expect-error intentionally removing to simulate old environment
    crypto.randomUUID = undefined;
    try {
      const id = createId();
      expect(typeof id).toBe("string");
      expect(id.length).toBeGreaterThan(8);
    } finally {
      crypto.randomUUID = original;
    }
  });

  it("R7: fallback ids are unique across calls", () => {
    const original = crypto.randomUUID;
    // @ts-expect-error intentionally removing to simulate old environment
    crypto.randomUUID = undefined;
    try {
      const ids = Array.from({ length: 20 }, () => createId());
      expect(new Set(ids).size).toBe(20);
    } finally {
      crypto.randomUUID = original;
    }
  });
});
