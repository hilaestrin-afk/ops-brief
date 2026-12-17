/**
 * The Content Security Policy: which scripts, styles, fonts and images a page
 * may load. It's the browser's last line of defence if something unexpected
 * ever ends up in a page.
 *
 * Strict by design:
 * - Scripts run only if they carry this page view's random nonce, which Next.js
 *   adds to its own scripts. Anything injected into the page has no nonce, so
 *   it doesn't run. ('strict-dynamic' lets those trusted scripts load the
 *   app's other script files.)
 * - Styles and fonts come only from the app itself. Fonts ship with the app,
 *   so nothing is fetched from another site.
 * - No other site may frame the page, and forms may post only to the app.
 *
 * In development React needs 'unsafe-eval' for its error overlay; production
 * never gets it.
 */
export function buildCsp(nonce: string, { dev = false }: { dev?: boolean } = {}): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'${dev ? " 'unsafe-inline'" : ""}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** For responses that are never a page, such as the Refresh endpoint: nothing may load at all. */
export const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

/** A fresh, unguessable nonce for each page view. */
export function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
