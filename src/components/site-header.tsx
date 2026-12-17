"use client";
/**
 * The bar at the top of every screen: the Ops Brief name, which always goes
 * home, and a link to each screen. It is rendered on the server too, so it
 * works with JavaScript switched off; the browser code only keeps the
 * "you are here" mark right when moving between screens.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HOME_HREF, navFor } from "@/views/nav";

export function SiteHeader() {
  const links = navFor(usePathname());
  return (
    <header className="site-header">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 md:px-8">
        <Link href={HOME_HREF} className="site-name mono text-sm font-semibold uppercase tracking-widest">
          Ops Brief<span className="sr-only">, home</span>
        </Link>
        <nav aria-label="Screens">
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="nav-link mono text-xs uppercase tracking-widest"
                  aria-current={link.current ? "page" : undefined}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
