"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import { useLocalStorage } from "@/hooks/use-local-storage";
import {
  MAX_TODO_LENGTH,
  createId,
  isTodoArray,
} from "@/lib/todo-validation";
import type { Priority, Todo, TodoFilter } from "@/lib/types";

export const TODOS_STORAGE_KEY = "my-todo-app:todos";

export interface UseTodosResult {
  todos: Todo[];
  visible: Todo[];
  remaining: number;
  hasCompleted: boolean;
  filter: TodoFilter;
  hydrated: boolean;
  /** R8: Non-null when a localStorage write failed (e.g. quota exceeded). */
  writeError: Error | null;
  setFilter: (filter: TodoFilter) => void;
  add: (text: string, priority?: Priority, dueDate?: number | null) => boolean;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  reorder: (activeId: string, overId: string) => void;
  clearCompleted: () => void;
  dismissWriteError: () => void;
}

export function useTodos(): UseTodosResult {
  // R8: surface write errors to the UI
  const [writeError, setWriteError] = useState<Error | null>(null);
  const onWriteError = useCallback((err: unknown) => {
    setWriteError(err instanceof Error ? err : new Error(String(err)));
  }, []);
  const dismissWriteError = useCallback(() => setWriteError(null), []);

  const [todos, setTodos, hydrated] = useLocalStorage<Todo[]>(
    TODOS_STORAGE_KEY,
    [],
    { validate: isTodoArray, onWriteError },
  );

  const [filter, setFilter] = useState<TodoFilter>("all");

  // R2 (approach A): mutations read this ref so they always see the latest
  // hydrated value without needing to re-create callbacks on each render.
  const hydratedRef = useRef(hydrated);
  hydratedRef.current = hydrated;

  const visible = useMemo(() => {
    if (filter === "active") return todos.filter((t) => !t.completed);
    if (filter === "completed") return todos.filter((t) => t.completed);
    return todos;
  }, [todos, filter]);

  const remaining = useMemo(
    () => todos.filter((t) => !t.completed).length,
    [todos],
  );

  const hasCompleted = useMemo(
    () => todos.some((t) => t.completed),
    [todos],
  );

  const add = useCallback(
    (text: string, priority: Priority = "medium", dueDate: number | null = null): boolean => {
      // R2: Prevent writes before localStorage has been read; avoids a race
      // where the hydration effect later clobbers the optimistic state.
      if (!hydratedRef.current) return false;
      const trimmed = text.trim();
      // M2: Server-side length guard (browser maxLength can be bypassed)
      if (!trimmed || trimmed.length > MAX_TODO_LENGTH) return false;
      // R9: Guard against NaN/Infinity dueDate
      if (dueDate !== null && !Number.isFinite(dueDate)) {
        dueDate = null;
      }
      const next: Todo = {
        id: createId(),
        text: trimmed,
        completed: false,
        createdAt: Date.now(),
        priority,
        dueDate,
      };
      setTodos((prev) => [next, ...prev]);
      return true;
    },
    [setTodos],
  );

  const toggle = useCallback(
    (id: string) => {
      // No-op for unknown ids is intentional (idempotent update).
      if (!hydratedRef.current) return;
      setTodos((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, completed: !t.completed } : t,
        ),
      );
    },
    [setTodos],
  );

  const remove = useCallback(
    (id: string) => {
      // No-op for unknown ids is intentional (idempotent update).
      if (!hydratedRef.current) return;
      setTodos((prev) => prev.filter((t) => t.id !== id));
    },
    [setTodos],
  );

  const reorder = useCallback(
    (activeId: string, overId: string) => {
      if (!hydratedRef.current) return;
      if (activeId === overId) return;
      setTodos((prev) => {
        const fromIndex = prev.findIndex((t) => t.id === activeId);
        const toIndex = prev.findIndex((t) => t.id === overId);
        if (fromIndex === -1 || toIndex === -1) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return next;
      });
    },
    [setTodos],
  );

  const clearCompleted = useCallback(() => {
    if (!hydratedRef.current) return;
    setTodos((prev) => prev.filter((t) => !t.completed));
  }, [setTodos]);

  return {
    todos,
    visible,
    remaining,
    hasCompleted,
    filter,
    hydrated,
    writeError,
    setFilter,
    add,
    toggle,
    remove,
    reorder,
    clearCompleted,
    dismissWriteError,
  };
}
