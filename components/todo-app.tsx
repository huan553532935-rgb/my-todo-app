"use client";

import { useCallback, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Calendar, CheckCircle2, Flag, GripVertical, ListTodo, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useTodos } from "@/hooks/use-todos";
import { MAX_TODO_LENGTH } from "@/lib/todo-validation";
import { cn } from "@/lib/utils";
import { PRIORITY_LABELS, type Priority, type TodoFilter } from "@/lib/types";

const FILTERS: { label: string; value: TodoFilter }[] = [
  { label: "全部", value: "all" },
  { label: "进行中", value: "active" },
  { label: "已完成", value: "completed" },
];

const PRIORITY_OPTIONS: { label: string; value: Priority }[] = [
  { label: "高", value: "high" },
  { label: "中", value: "medium" },
  { label: "低", value: "low" },
];

const PRIORITY_COLORS: Record<Priority, string> = {
  high: "text-red-600 bg-red-50 border-red-200",
  medium: "text-amber-600 bg-amber-50 border-amber-200",
  low: "text-sky-600 bg-sky-50 border-sky-200",
};

function formatDueDate(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const target = new Date(ts);
  target.setHours(0, 0, 0, 0);

  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  if (target.getTime() === today.getTime()) return `今天 ${m}/${day}`;
  if (target.getTime() === tomorrow.getTime()) return `明天 ${m}/${day}`;
  return `${y}/${m}/${day}`;
}

function isOverdue(ts: number): boolean {
  return ts < Date.now();
}

function fromISODate(s: string): number | null {
  if (!s) return null;
  const ts = new Date(s + "T00:00:00").getTime();
  return Number.isFinite(ts) ? ts : null;
}

export function TodoApp() {
  const {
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
  } = useTodos();
  const [draft, setDraft] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDateStr, setDueDateStr] = useState("");

  // R10: drag-and-drop state
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null);
  dragRef.current = dragId;

  const handleDragStart = useCallback((e: React.DragEvent, id: string) => {
    setDragId(id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
    // R10: set drag image to semi-transparent clone for better UX
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "0.5";
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, id: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragRef.current !== id) {
      setDragOverId(id);
    }
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOverId(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, targetId: string) => {
      e.preventDefault();
      const activeId = dragRef.current;
      if (activeId && activeId !== targetId) {
        reorder(activeId, targetId);
      }
      setDragId(null);
      setDragOverId(null);
    },
    [reorder],
  );

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "";
    }
    setDragId(null);
    setDragOverId(null);
  }, []);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const dueDate = fromISODate(dueDateStr);
    if (add(draft, priority, dueDate)) {
      setDraft("");
      setDueDateStr("");
      setPriority("medium");
    }
  }

  function handleInputKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") setDraft("");
  }

  return (
    <Card className="w-full max-w-xl shadow-xl border-border/60 backdrop-blur-sm bg-card/80">
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ListTodo className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl">我的待办</CardTitle>
        </div>
        <CardDescription aria-live="polite">
          {hydrated
            ? remaining === 0
              ? todos.length === 0
                ? "今天想做点什么？"
                : "全部完成 ✨ 给自己一个奖励吧"
              : `还有 ${remaining} 件事待处理`
            : "加载中…"}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {writeError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <span>无法保存到本地存储（可能空间已满或浏览器禁用了存储）。</span>
            <button
              onClick={dismissWriteError}
              aria-label="关闭错误提示"
              className="shrink-0 underline hover:no-underline"
            >
              关闭
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex gap-2">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleInputKey}
              placeholder="输入新的待办事项…"
              aria-label="新待办内容"
              maxLength={MAX_TODO_LENGTH}
              className="flex-1"
            />
            <Button type="submit" disabled={!draft.trim() || !hydrated}>
              <Plus aria-hidden="true" />
              添加
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex gap-0.5 rounded-lg bg-muted p-1">
              {PRIORITY_OPTIONS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  aria-pressed={priority === p.value}
                  onClick={() => setPriority(p.value)}
                  className={cn(
                    "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    priority === p.value
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Flag className="h-3 w-3" />
                  {p.label}
                </button>
              ))}
            </div>
            <div className="relative flex-1">
              <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="date"
                value={dueDateStr}
                onChange={(e) => setDueDateStr(e.target.value)}
                aria-label="截止日期"
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
        </form>

        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1 rounded-lg bg-muted p-1">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  filter === f.value
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          {hasCompleted && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearCompleted}
              className="text-muted-foreground hover:text-destructive"
            >
              清除已完成
            </Button>
          )}
        </div>

        <ul className="space-y-2">
          {hydrated && visible.length === 0 && (
            <li className="flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
              <CheckCircle2 className="h-10 w-10 opacity-30" />
              <p className="text-sm">
                {filter === "completed"
                  ? "还没有已完成的事项"
                  : filter === "active"
                    ? "没有进行中的事项"
                    : "暂无待办，添加一项试试"}
              </p>
            </li>
          )}
          {visible.map((todo) => {
            const overdue = todo.dueDate !== null && !todo.completed && isOverdue(todo.dueDate);
            const isDragging = dragId === todo.id;
            const isDragOver = dragOverId === todo.id;
            return (
              <li
                key={todo.id}
                draggable
                onDragStart={(e) => handleDragStart(e, todo.id)}
                onDragOver={(e) => handleDragOver(e, todo.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, todo.id)}
                onDragEnd={handleDragEnd}
                className={cn(
                  "group flex items-center gap-3 rounded-lg border border-transparent bg-secondary/40 p-3 transition-all hover:border-border hover:bg-secondary/70 focus-within:border-border focus-within:bg-secondary/70",
                  todo.completed && "opacity-60",
                  overdue && "border-red-200 bg-red-50/40 hover:border-red-300 hover:bg-red-50/60",
                  isDragging && "opacity-50",
                  isDragOver && "border-t-2 border-t-primary",
                )}
              >
                <button
                  type="button"
                  aria-label={`拖拽排序 "${todo.text}"`}
                  className="cursor-grab touch-manipulation text-muted-foreground/40 hover:text-muted-foreground active:cursor-grabbing focus-visible:outline-none focus-visible:text-muted-foreground"
                  tabIndex={-1}
                >
                  <GripVertical className="h-4 w-4" />
                </button>
                <Checkbox
                  checked={todo.completed}
                  onCheckedChange={() => toggle(todo.id)}
                  aria-label={`标记 "${todo.text}" 为${todo.completed ? "未完成" : "已完成"}`}
                />
                <div className="flex-1 min-w-0">
                  <span
                    className={cn(
                      "block break-words text-sm",
                      todo.completed && "line-through text-muted-foreground",
                    )}
                  >
                    {todo.text}
                  </span>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center rounded border px-1.5 py-px text-[10px] font-medium",
                        PRIORITY_COLORS[todo.priority],
                      )}
                    >
                      {PRIORITY_LABELS[todo.priority]}
                    </span>
                    {todo.dueDate !== null && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-0.5 text-[10px]",
                          overdue ? "font-semibold text-red-600" : "text-muted-foreground",
                        )}
                      >
                        <Calendar className="h-3 w-3" />
                        {formatDueDate(todo.dueDate)}
                        {overdue && " 已过期"}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(todo.id)}
                  aria-label={`删除 "${todo.text}"`}
                  className="h-8 w-8 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 hover:text-destructive"
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
