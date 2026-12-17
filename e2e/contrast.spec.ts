import { expect, test } from "@playwright/test";
import { NAV_LINKS } from "../src/views/nav";

/**
 * Text contrast on every screen, in light and dark.
 *
 * axe can't judge contrast on these pages because of the faint paper grain
 * behind the text, so it marks every text as "needs review". This test does
 * the sum itself: for every piece of visible text it takes the text colour and
 * the solid colour behind it, and checks WCAG 2.1 AA: at least 4.5 to 1, or
 * 3 to 1 for large text (24px, or 18.66px bold). The grain is under 4%
 * opacity, so the solid colour is the honest background.
 */
for (const link of NAV_LINKS) {
  test(`${link.label}: all text has enough contrast`, async ({ page }) => {
    await page.goto(link.href);
    await expect(page.locator("h1")).toBeVisible();
    const failures = await page.evaluate(() => {
      const parse = (c: string) => {
        const m = c.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const [r = 0, g = 0, b = 0, a = 1] = (m[1] ?? "").split(/[ ,/]+/).filter(Boolean).map(Number);
        return { r, g, b, a };
      };
      const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const blend = (top: { r: number; g: number; b: number; a: number }, under: { r: number; g: number; b: number }) => ({
        r: top.r * top.a + under.r * (1 - top.a),
        g: top.g * top.a + under.g * (1 - top.a),
        b: top.b * top.a + under.b * (1 - top.a),
      });
      const background = (el: Element) => {
        const layers: { r: number; g: number; b: number; a: number }[] = [];
        for (let e: Element | null = el; e; e = e.parentElement) {
          const c = parse(getComputedStyle(e).backgroundColor);
          if (c && c.a > 0) {
            layers.push(c);
            if (c.a >= 1) break;
          }
        }
        let base = { r: 255, g: 255, b: 255 };
        for (const l of layers.reverse()) base = blend(l, base);
        return base;
      };
      const out: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set<Element>();
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || seen.has(el) || !n.textContent?.trim()) continue;
        seen.add(el);
        const s = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        if (s.visibility === "hidden" || s.display === "none" || box.width === 0 || box.height === 0) continue;
        if (el.closest("[aria-hidden='true'], .skip-link, [hidden]")) continue;
        if (el.closest("svg") && !(el instanceof SVGTextElement) && el.tagName !== "text") continue;
        const fgRaw = parse(el instanceof SVGElement ? s.fill : s.color);
        if (!fgRaw) continue;
        const bg = background(el);
        const fg = blend({ ...fgRaw, a: fgRaw.a * Number(s.opacity || 1) }, bg);
        const hi = Math.max(lum(fg), lum(bg));
        const lo = Math.min(lum(fg), lum(bg));
        const ratio = (hi + 0.05) / (lo + 0.05);
        const size = parseFloat(s.fontSize);
        const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
        const need = large ? 3 : 4.5;
        if (ratio < need) out.push(`${ratio.toFixed(2)} < ${need}: "${n.textContent.trim().slice(0, 40)}" <${el.tagName.toLowerCase()} class="${el.getAttribute("class") ?? ""}">`);
      }
      return out;
    });
    expect(failures).toEqual([]);
  });
}
