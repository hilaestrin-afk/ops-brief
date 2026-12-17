/**
 * The screens in the top bar, in order. Every screen shows this bar, so there
 * is always a way back to the home screen (Open issues). A new screen gets a
 * line here, and a test fails if one is missing.
 */
export type NavLink = { href: string; label: string };

export const HOME_HREF = "/";

export const NAV_LINKS: readonly NavLink[] = [
  { href: HOME_HREF, label: "Open issues" },
  { href: "/teams", label: "Teams" },
  { href: "/okrs", label: "OKRs" },
  { href: "/rollouts", label: "Rollouts" },
  { href: "/decisions", label: "Decisions" },
  { href: "/setup", label: "Setup check" },
];

/** True when `pathname` is the screen `href` points to (or a page under it). */
export function isCurrent(href: string, pathname: string | null): boolean {
  if (!pathname) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (href === HOME_HREF) return path === HOME_HREF;
  return path === href || path.startsWith(`${href}/`);
}

/** The links with the current screen marked, for aria-current. */
export function navFor(pathname: string | null): (NavLink & { current: boolean })[] {
  return NAV_LINKS.map((link) => ({ ...link, current: isCurrent(link.href, pathname) }));
}
