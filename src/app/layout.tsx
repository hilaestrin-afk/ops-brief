import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ops Brief",
  description: "A weekly brief for R&D leaders, straight from Jira.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="grain min-h-screen bg-bg text-fg antialiased">
        <a href="#main" className="skip-link mono text-xs">
          Skip to the brief
        </a>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
