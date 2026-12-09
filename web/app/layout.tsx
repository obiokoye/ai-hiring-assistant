import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Hiring Assistant",
  description: "Blind, evidence-based CV screening with a human in the loop. Day 30 of 30 Days of AI Agents.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0E1834" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
