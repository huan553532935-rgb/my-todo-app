import { TodoApp } from "@/components/todo-app";

export default function Home() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden p-4 sm:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,hsl(220_90%_85%/0.45),transparent),radial-gradient(40%_40%_at_100%_100%,hsl(280_90%_85%/0.35),transparent)]"
      />
      <TodoApp />
    </main>
  );
}
