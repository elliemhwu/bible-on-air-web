import { expect, test } from "@playwright/test";

// Published by global.setup.ts: 11/24, 11/25 and 11/26 (with a cover)
const isPhone = (name: string) => name === "phone";

test.describe("reader", () => {
  test("opens on the latest published devotional", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/\d{4}-\d{2}-\d{2}$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("shows a devotional: date, reference, title and every section", async ({ page }) => {
    await page.goto("/2026-11-26");
    await expect(page).toHaveTitle("復活福音的恩典｜Bible On Air");
    await expect(page.getByRole("heading", { level: 1, name: "復活福音的恩典" })).toBeVisible();
    await expect(page.getByText("2026年11月26日")).toBeVisible();

    const headings = page.getByRole("heading", { level: 2 });
    await expect(headings).toHaveText(["哥林多前書 15:1–11", "觀察與思想", "今日靈修", "背誦經文", "回應與禱告"]);

    // Verses come from the API's verse cache
    await expect(page.getByText("林前15:1 的經文")).toBeVisible();
    await expect(page.getByText("保羅傳的福音是什麼？")).toBeVisible();
    await expect(page.getByText("── 哥林多前書 15:10")).toBeVisible();
  });

  test("moves to older and newer days", async ({ page }) => {
    // Enter, not click: on phones scroll snapping keeps nudging the page while
    // Playwright waits for the link at the bottom to hold still
    await page.goto("/2026-11-25");
    await page.getByRole("link", { name: /2026年11月24日/ }).press("Enter");
    await expect(page).toHaveURL(/\/2026-11-24$/);
    await expect(page.getByRole("heading", { level: 1, name: "恩典的開始" })).toBeVisible();

    await page.getByRole("link", { name: /2026年11月25日/ }).press("Enter");
    await expect(page).toHaveURL(/\/2026-11-25$/);
  });

  test("does not show days that are not published", async ({ page }) => {
    const res = await page.goto("/2026-11-23");
    expect(res?.status()).toBe(404);
  });

  test("puts the cover under the title on wide screens and in 背誦經文 on phones", async ({ page }, info) => {
    await page.goto("/2026-11-26");
    // Both copies are in the page; CSS shows one (hidden ones are not in the a11y tree)
    const covers = page.locator('img[alt="復活福音的恩典"]');
    await expect(covers).toHaveCount(2);
    await expect(covers.filter({ visible: true })).toHaveCount(1);

    const memory = page.locator("section", { has: page.getByRole("heading", { name: "背誦經文" }) });
    const underTitle = page.locator("section.reader-opening img, header ~ div img").first();
    if (isPhone(info.project.name)) {
      await expect(memory.locator("img")).toBeVisible();
      await expect(underTitle).toBeHidden();
    } else {
      await expect(memory.locator("img")).toBeHidden();
      await expect(underTitle).toBeVisible();
    }
  });

  test("on phones, each section is a page that scrolling settles on", async ({ page }, info) => {
    test.skip(!isPhone(info.project.name), "phones only");
    await page.goto("/2026-11-26");
    const snap = await page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType);
    expect(snap).toContain("y");

    const pages = page.locator("section.reader-page");
    await expect(pages).toHaveCount(6);
    const viewport = page.viewportSize()!;
    // Every section page fills at least the screen below the header
    for (const i of [1, 2, 4, 5]) {
      const box = (await pages.nth(i).boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(viewport.height - 56 - 1);
    }
  });

  test("lists the published days of a month in the history", async ({ page }) => {
    await page.goto("/history/2026-11");
    await expect(page.getByRole("link", { name: /復活福音的恩典/ })).toBeVisible();
    await page.getByRole("link", { name: /恩典的延續/ }).click();
    await expect(page).toHaveURL(/\/2026-11-25$/);
  });
});
