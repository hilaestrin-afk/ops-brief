import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { NAV_LINKS } from "../src/views/nav";

/**
 * Accessibility on every screen, in light and dark (the two Playwright
 * projects). axe checks the page against WCAG 2.1 A and AA: colour
 * contrast, names on buttons, links and form fields, headings, landmarks
 * and the page language. The keyboard tests cover what axe can't see.
 */
const WCAG_21_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

for (const link of NAV_LINKS) {
  test(`${link.label} meets WCAG 2.1 AA`, async ({ page }) => {
    await page.goto(link.href);
    await expect(page.locator("h1")).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG_21_AA).analyze();
    const problems = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
    expect(problems).toEqual([]);
  });
}

test("the first Tab shows the skip link, and it jumps past the top bar", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to the brief" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
  // The next Tab lands inside the brief, not back in the top bar.
  await page.keyboard.press("Tab");
  const inMain = await page.evaluate(() => Boolean(document.activeElement?.closest("main")));
  expect(inMain).toBe(true);
});

test("every screen can be reached with the keyboard alone", async ({ page }) => {
  await page.goto("/");
  for (const link of NAV_LINKS.filter((l) => l.href !== "/")) {
    const target = page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: link.label });
    await target.focus();
    await expect(target).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${link.href}$`));
    await expect(page.locator("h1")).toBeVisible();
  }
});

test("focus is always visible", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Screens" }).getByRole("link").first();
  await nav.focus();
  const outline = await nav.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(outline.style).not.toBe("none");
  expect(outline.width).toBeGreaterThanOrEqual(2);
});

// WCAG 1.4.10 Reflow: at 320px wide (a phone, or 400% zoom) the page itself
// never scrolls sideways. Wide tables scroll inside their own box.
test.describe("on a 320px-wide screen", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  for (const link of NAV_LINKS) {
    test(`${link.label} fits without sideways scrolling`, async ({ page }) => {
      await page.goto(link.href);
      await expect(page.locator("h1")).toBeVisible();
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(320);
    });
  }
});
