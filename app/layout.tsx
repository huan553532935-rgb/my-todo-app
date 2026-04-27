import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "My Todo App",
  description: "一个用 Next.js 15 + Tailwind + shadcn/ui 构建的极简待办应用",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-background font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
