"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { CheckCircle2, ListTodo, Plus, Trash2 } from "lucide-react";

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
import type { TodoFilter } from "@/lib/types";

const FILTERS: { label: string; value: TodoFilter }[] = [
  { label: "全部", value: "all" },
  { label: "进行中", value: "active" },
  { label: "已完成", value: "completed" },
];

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
    clearCompleted,
    dismissWriteError,
  } = useTodos();
  const [draft, setDraft] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (add(draft)) setDraft("");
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
        {/* R8: Inline write-error alert — no extra dependency needed */}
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

        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleInputKey}
            placeholder="输入新的待办事项…"
            aria-label="新待办内容"
            maxLength={MAX_TODO_LENGTH}
            className="flex-1"
          />
          {/* R2: Disabled before hydration to prevent pre-hydration writes */}
          <Button type="submit" disabled={!draft.trim() || !hydrated}>
            <Plus />
            添加
          </Button>
        </form>

        <div className="flex items-center justify-between gap-2">
          {/* R4: Removed half-ARIA tablist/tab/aria-selected; plain aria-pressed
              is correct here — there is no associated tabpanel. */}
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
          {visible.map((todo) => (
            <li
              key={todo.id}
              className={cn(
                "group flex items-center gap-3 rounded-lg border border-transparent bg-secondary/40 p-3 transition-all hover:border-border hover:bg-secondary/70 focus-within:border-border focus-within:bg-secondary/70",
                todo.completed && "opacity-60",
              )}
            >
              <Checkbox
                checked={todo.completed}
                onCheckedChange={() => toggle(todo.id)}
                aria-label={`标记 "${todo.text}" 为${todo.completed ? "未完成" : "已完成"}`}
              />
              <span
                className={cn(
                  "flex-1 break-words text-sm",
                  todo.completed && "line-through text-muted-foreground",
                )}
              >
                {todo.text}
              </span>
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
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
