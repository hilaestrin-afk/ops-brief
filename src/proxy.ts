/**
 * The one checkpoint every page passes through (Next.js calls it the proxy).
 *
 * Today it gives each page view a fresh nonce and the strict Content Security
 * Policy built from it (see security/csp.ts). When Ops Brief gets a sign-in
 * later, the check goes here too, so no page can be reached around it.
 *
 * The other security headers are set for every response in next.config.ts.
 */
import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, newNonce } from "./security/csp";

/** Pages are only ever read. Any other method gets a plain 405. (Node refuses TRACE before it gets here.) */
const PAGE_METHODS = new Set(["GET", "HEAD"]);

export function proxy(request: NextRequest) {
  if (!PAGE_METHODS.has(request.method)) {
    return new NextResponse(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const nonce = newNonce();
  const csp = buildCsp(nonce, { dev: process.env.NODE_ENV === "development" });

  // Next.js reads the nonce from the request's policy and adds it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Every page, but not the API, built files or the icon, which get their own headers.
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
