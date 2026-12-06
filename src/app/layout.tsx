import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sureka OS — Lightweight WebOS & Senku AI",
  description:
    "Lightweight Linux-inspired browser operating system with a virtual filesystem, terminal, custom app studio, and built-in Senku AI assistant.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="h-full overflow-hidden bg-zinc-950 text-zinc-100 font-sans selection:bg-emerald-500/30 selection:text-emerald-100">
        {children}
      </body>
    </html>
  );
}
