import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TODOS_STORAGE_KEY, useTodos } from "./use-todos";

describe("useTodos", () => {
  it("starts empty when no persisted state", () => {
    const { result } = renderHook(() => useTodos());
    expect(result.current.todos).toEqual([]);
    expect(result.current.remaining).toBe(0);
    expect(result.current.hasCompleted).toBe(false);
  });

  it("add prepends a trimmed todo and returns true", () => {
    const { result } = renderHook(() => useTodos());
    act(() => {
      result.current.add("  buy milk  ");
    });
    expect(result.current.todos).toHaveLength(1);
    expect(result.current.todos[0].text).toBe("buy milk");
    expect(result.current.todos[0].completed).toBe(false);
    // R9: defaults
    expect(result.current.todos[0].priority).toBe("medium");
    expect(result.current.todos[0].dueDate).toBeNull();

    act(() => {
      result.current.add("walk dog", "high", 1_800_000_000_000);
    });
    expect(result.current.todos[0].text).toBe("walk dog");
    expect(result.current.todos[0].priority).toBe("high");
    expect(result.current.todos[0].dueDate).toBe(1_800_000_000_000);
    expect(result.current.todos[1].text).toBe("buy milk");
  });

  it("add rejects empty / whitespace-only input", () => {
    const { result } = renderHook(() => useTodos());
    let ok: boolean | undefined;
    act(() => {
      ok = result.current.add("   ");
    });
    expect(ok).toBe(false);
    expect(result.current.todos).toHaveLength(0);
  });

  it("add rejects strings longer than 200 chars", () => {
    const { result } = renderHook(() => useTodos());
    let ok: boolean | undefined;
    act(() => {
      ok = result.current.add("x".repeat(201));
    });
    expect(ok).toBe(false);
    expect(result.current.todos).toHaveLength(0);
  });

  // R9: NaN / Infinity dueDate silently defaults to null
  it("R9: add defaults NaN/Infinity dueDate to null", () => {
    const { result } = renderHook(() => useTodos());
    act(() => result.current.add("task", "high", NaN));
    expect(result.current.todos[0].dueDate).toBeNull();

    act(() => result.current.add("task2", "low", Infinity));
    expect(result.current.todos[0].dueDate).toBeNull();
  });

  it("toggle flips completed state", () => {
    const { result } = renderHook(() => useTodos());
    act(() => {
      result.current.add("task");
    });
    const id = result.current.todos[0].id;
    act(() => result.current.toggle(id));
    expect(result.current.todos[0].completed).toBe(true);
    expect(result.current.remaining).toBe(0);
    expect(result.current.hasCompleted).toBe(true);

    act(() => result.current.toggle(id));
    expect(result.current.todos[0].completed).toBe(false);
  });

  it("remove deletes by id and leaves others untouched", () => {
    const { result } = renderHook(() => useTodos());
    act(() => {
      result.current.add("a");
      result.current.add("b");
      result.current.add("c");
    });
    const second = result.current.todos[1];
    act(() => result.current.remove(second.id));
    expect(result.current.todos.map((t) => t.text)).toEqual(["c", "a"]);
  });

  it("reorder moves item by id", () => {
    const { result } = renderHook(() => useTodos());
    act(() => {
      result.current.add("a");
      result.current.add("b");
      result.current.add("c");
    });
    // Initial: ["c", "b", "a"] (prepended)
    expect(result.current.todos.map((t) => t.text)).toEqual(["c", "b", "a"]);

    const b = result.current.todos.find((t) => t.text === "b")!;
    const c = result.current.todos.find((t) => t.text === "c")!;
    // Move "b" before "c"
    act(() => result.current.reorder(b.id, c.id));
    expect(result.current.todos.map((t) => t.text)).toEqual(["b", "c", "a"]);
  });

  it("reorder is no-op when ids are same or not found", () => {
    const { result } = renderHook(() => useTodos());
    act(() => {
      result.current.add("x");
      result.current.add("y");
    });
    const x = result.current.todos.find((t) => t.text === "x")!;
    // Same id
    act(() => result.current.reorder(x.id, x.id));
    expect(result.current.todos.map((t) => t.text)).toEqual(["y", "x"]);
    // Unknown id
    act(() => result.current.reorder("nonexistent", x.id));
    expect(result.current.todos.map((t) => t.text)).toEqual(["y", "x"]);
  });

  it("clearCompleted removes only completed todos", () => {
    const { result } = renderHook(() => useTodos());
    act(() => {
      result.current.add("keep");
      result.current.add("drop");
    });
    const drop = result.current.todos.find((t) => t.text === "drop")!;
    act(() => result.current.toggle(drop.id));
    act(() => result.current.clearCompleted());
    expect(result.current.todos.map((t) => t.text)).toEqual(["keep"]);
  });

  it("filter active hides completed; filter completed hides active", () => {
    const { result } = renderHook(() => useTodos());
    act(() => {
      result.current.add("active-1");
      result.current.add("done-1");
    });
    const done = result.current.todos.find((t) => t.text === "done-1")!;
    act(() => result.current.toggle(done.id));

    act(() => result.current.setFilter("active"));
    expect(result.current.visible.map((t) => t.text)).toEqual(["active-1"]);

    act(() => result.current.setFilter("completed"));
    expect(result.current.visible.map((t) => t.text)).toEqual(["done-1"]);

    act(() => result.current.setFilter("all"));
    expect(result.current.visible).toHaveLength(2);
  });

  it("hydrates from localStorage on mount and ignores corrupted payloads", () => {
    window.localStorage.setItem(
      TODOS_STORAGE_KEY,
      JSON.stringify([
        {
          id: "abc",
          text: "from disk",
          completed: false,
          createdAt: 1000,
          priority: "low",
          dueDate: null,
        },
      ]),
    );
    const { result } = renderHook(() => useTodos());
    expect(result.current.todos).toHaveLength(1);
    expect(result.current.todos[0].text).toBe("from disk");

    // Missing priority/dueDate — validate rejects
    window.localStorage.setItem(TODOS_STORAGE_KEY, JSON.stringify([{ id: 1 }]));
    const corrupted = renderHook(() => useTodos());
    expect(corrupted.result.current.todos).toEqual([]);

    // Invalid priority
    window.localStorage.setItem(
      TODOS_STORAGE_KEY,
      JSON.stringify([
        {
          id: "x",
          text: "bad",
          completed: false,
          createdAt: 1000,
          priority: "urgent",
          dueDate: null,
        },
      ]),
    );
    const badPriority = renderHook(() => useTodos());
    expect(badPriority.result.current.todos).toEqual([]);
  });
});
