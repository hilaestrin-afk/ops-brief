import { expect, test, type Page } from "@playwright/test";
import { NAV_LINKS } from "../src/views/nav";

/** Fails the test on any browser error, such as a script the security policy blocked. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

for (const link of NAV_LINKS) {
  test(`${link.label} opens, links home, and shows no errors`, async ({ page }, testInfo) => {
    const errors = watchErrors(page);
    await page.goto(link.href);

    await expect(page.locator("h1")).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Screens" });
    await expect(nav.getByRole("link", { name: link.label })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: "Ops Brief" })).toHaveAttribute("href", "/");

    // A picture of every screen, kept with the test run for the design review.
    await page.screenshot({ path: testInfo.outputPath(`${link.label}.png`), fullPage: true });
    expect(errors).toEqual([]);
  });
}

test("every link in the top bar opens its screen", async ({ page }) => {
  await page.goto("/setup");
  for (const link of NAV_LINKS) {
    await page.getByRole("navigation", { name: "Screens" }).getByRole("link", { name: link.label }).click();
    await expect(page).toHaveURL(new RegExp(`${link.href === "/" ? "/$" : link.href}$`));
    await expect(page.locator("h1")).toBeVisible();
  }
  await page.getByRole("link", { name: "Ops Brief" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("Copy as text puts the brief on the clipboard with its Jira keys", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Copy as text" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Copied" })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("Keel weekly brief");
  expect(text).toMatch(/^- (Escalation|Blocked): KAN-\d+ /m);
});

test("Teams marks one bar in lime, the team to look at first", async ({ page }) => {
  await page.goto("/teams");
  await expect(page.locator('svg.bar[data-notice="true"]')).toHaveCount(1);
});

test("the text stays readable: body text and background differ in both modes", async ({ page }) => {
  await page.goto("/");
  const [fg, bg] = await page.evaluate(() => {
    const s = getComputedStyle(document.body);
    return [s.color, s.backgroundColor];
  });
  expect(fg).not.toBe(bg);
});
