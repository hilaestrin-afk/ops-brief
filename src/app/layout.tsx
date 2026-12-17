import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ops Brief",
  description: "A weekly brief for R&D leaders, straight from Jira.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg text-fg antialiased">{children}</body>
    </html>
  );
}
