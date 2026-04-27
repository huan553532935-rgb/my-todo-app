import type { Todo } from "./types";

export const MAX_TODO_LENGTH = 200;

export function isTodo(value: unknown): value is Todo {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.text === "string" &&
    // R3: MAX_TODO_LENGTH guards against DOS payloads bloating localStorage parse
    v.text.length <= MAX_TODO_LENGTH &&
    typeof v.completed === "boolean" &&
    // R3: Number.isFinite rejects NaN / Infinity which pass typeof === "number"
    typeof v.createdAt === "number" &&
    Number.isFinite(v.createdAt)
  );
}

export function isTodoArray(value: unknown): value is Todo[] {
  return Array.isArray(value) && value.every(isTodo);
}

// R5: Falls back to a random string instead of throwing, so legacy environments
// (no crypto.randomUUID) degrade gracefully instead of crashing on first add.
// Collision probability of the fallback is acceptable for a single-user client app.
export function createId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  // Fallback: ~80 bits of entropy, fine for local todo IDs.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;
}
