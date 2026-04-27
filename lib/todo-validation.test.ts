import { describe, expect, it } from "vitest";

import {
  MAX_TODO_LENGTH,
  createId,
  isTodo,
  isTodoArray,
} from "./todo-validation";
import type { Todo } from "./types";

const VALID_TODO: Todo = {
  id: "abc",
  text: "buy milk",
  completed: false,
  createdAt: 1_000_000,
  priority: "medium",
  dueDate: null,
};

describe("isTodo", () => {
  it("accepts a valid Todo", () => {
    expect(isTodo(VALID_TODO)).toBe(true);
  });

  it("accepts a valid Todo with a dueDate timestamp", () => {
    expect(isTodo({ ...VALID_TODO, dueDate: 1_700_000_000_000 })).toBe(true);
  });

  it("rejects null / primitives / arrays", () => {
    expect(isTodo(null)).toBe(false);
    expect(isTodo("string")).toBe(false);
    expect(isTodo(42)).toBe(false);
    expect(isTodo([])).toBe(false);
  });

  it("rejects when id is not a string", () => {
    expect(isTodo({ ...VALID_TODO, id: 1 })).toBe(false);
  });

  it("rejects when completed is not a boolean", () => {
    expect(isTodo({ ...VALID_TODO, completed: 1 })).toBe(false);
  });

  // R3: typeof NaN === "number" but Number.isFinite(NaN) === false
  it("R3: rejects NaN createdAt", () => {
    expect(isTodo({ ...VALID_TODO, createdAt: NaN })).toBe(false);
  });

  it("R3: rejects Infinity createdAt", () => {
    expect(isTodo({ ...VALID_TODO, createdAt: Infinity })).toBe(false);
  });

  // R3: Prevent DOS payloads from bloating localStorage parsing
  it("R3: rejects text longer than MAX_TODO_LENGTH", () => {
    expect(isTodo({ ...VALID_TODO, text: "x".repeat(MAX_TODO_LENGTH + 1) })).toBe(
      false,
    );
  });

  it("accepts text exactly at MAX_TODO_LENGTH", () => {
    expect(isTodo({ ...VALID_TODO, text: "x".repeat(MAX_TODO_LENGTH) })).toBe(true);
  });

  // R9: priority field validation
  it("R9: rejects invalid priority values", () => {
    expect(isTodo({ ...VALID_TODO, priority: "urgent" })).toBe(false);
    expect(isTodo({ ...VALID_TODO, priority: "" })).toBe(false);
    expect(isTodo({ ...VALID_TODO, priority: 123 })).toBe(false);
  });

  it("R9: accepts all three valid priority levels", () => {
    expect(isTodo({ ...VALID_TODO, priority: "high" })).toBe(true);
    expect(isTodo({ ...VALID_TODO, priority: "medium" })).toBe(true);
    expect(isTodo({ ...VALID_TODO, priority: "low" })).toBe(true);
  });

  // R9: dueDate validation
  it("R9: rejects non-null non-number dueDate", () => {
    expect(isTodo({ ...VALID_TODO, dueDate: "2024-01-01" })).toBe(false);
  });

  it("R9: rejects NaN / Infinity dueDate", () => {
    expect(isTodo({ ...VALID_TODO, dueDate: NaN })).toBe(false);
    expect(isTodo({ ...VALID_TODO, dueDate: Infinity })).toBe(false);
  });
});

describe("isTodoArray", () => {
  it("accepts empty array", () => {
    expect(isTodoArray([])).toBe(true);
  });

  it("rejects array with one invalid item", () => {
    expect(
      isTodoArray([
        { id: "a", text: "ok", completed: false, createdAt: 1, priority: "low", dueDate: null },
        { bad: true },
      ]),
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
