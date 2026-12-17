import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HOME_HREF, NAV_LINKS, isCurrent, navFor } from "@/views/nav";

describe("top bar links", () => {
  it("starts with the home screen, Open issues", () => {
    expect(NAV_LINKS[0]).toEqual({ href: "/", label: "Open issues" });
    expect(HOME_HREF).toBe("/");
  });

  it("has a link for every screen in src/app", () => {
    const appDir = path.resolve(import.meta.dirname, "../src/app");
    const screens: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) {
          if (name !== "api") walk(full);
        } else if (name === "page.tsx") {
          const rel = path.relative(appDir, dir).split(path.sep).join("/");
          screens.push(rel ? `/${rel}` : "/");
        }
      }
    };
    walk(appDir);
    expect(screens.sort()).toEqual(NAV_LINKS.map((l) => l.href).sort());
  });

  it("marks only the screen you are on", () => {
    expect(navFor("/").filter((l) => l.current).map((l) => l.href)).toEqual(["/"]);
    expect(navFor("/setup").filter((l) => l.current).map((l) => l.href)).toEqual(["/setup"]);
    expect(navFor("/setup/").filter((l) => l.current).map((l) => l.href)).toEqual(["/setup"]);
  });

  it("doesn't mark home on other screens, or anything when the path is unknown", () => {
    expect(isCurrent("/", "/setup")).toBe(false);
    expect(isCurrent("/setup", "/setupx")).toBe(false);
    expect(navFor(null).some((l) => l.current)).toBe(false);
  });

  it("is shown on every screen, from the shared layout", () => {
    const layout = readFileSync(path.resolve(import.meta.dirname, "../src/app/layout.tsx"), "utf8");
    expect(layout).toContain("<SiteHeader />");
  });
});
