import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "NEON ARENA — Cyberpunk Battle Mode",
  description:
    "Turn-based cyberpunk arena. Pick a class, equip abilities, climb the ranked ladder.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-void text-gray-100 antialiased min-h-screen">{children}</body>
    </html>
  );
}
