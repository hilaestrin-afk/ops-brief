import type { NextConfig } from "next";
import { API_CSP } from "./src/security/csp";

/**
 * Security headers on every response. Pages get their strict, per-view
 * Content Security Policy from src/proxy.ts; the API gets a policy that lets
 * nothing load at all.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // The Docker image runs Next.js's small standalone server (see Dockerfile).
  // Other hosts, like Vercel, build the usual way.
  output: process.env.OPS_BRIEF_STANDALONE === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  reactStrictMode: true,
  // Live mode reads its settings file at run time, so make sure hosts like
  // Vercel ship the file with the app.
  outputFileTracingIncludes: {
    "/**": ["./ops-brief.config.yaml", "./examples/*.yaml"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/api/:path*",
        headers: [
          { key: "Content-Security-Policy", value: API_CSP },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
