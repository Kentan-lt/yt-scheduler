import "./globals.css";
import type { ReactNode } from "react";

export const metadata = { title: "YT Scheduler", description: "Schedule YouTube Shorts and videos, with Claude" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
