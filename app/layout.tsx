import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Oh My Chord",
  description: "浏览器端和弦谱管理与编辑",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
