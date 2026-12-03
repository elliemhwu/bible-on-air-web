import { expect, test } from "@playwright/test";
import { api, assign, savePlan } from "./support/api";
import { staff, storageFor } from "./support/staff";
import { acceptNextDialog, pinToday } from "./support/studio";

// The writer's own week: 3/1 – 3/6/2027, 林寫作 writes 3/1 and 3/2
const MONDAY = "2027-03-01";

test.use({ storageState: storageFor("writer") });

test.beforeAll(async () => {
  const ctx = await api();
  const { manager, writer } = staff();
  await savePlan(ctx, manager.token, MONDAY, {
    sundayTheme: "復活的盼望",
    sundayPassage: "林前15",
    days: ["林前15:1-11", "詩23", "林前15:12-19", "林前15:20-28", "林前15:29-34", "林前15:35-49"],
  });
  await assign(ctx, manager.token, [
    { date: "2027-03-01", team: "writer", userId: writer.id },
    { date: "2027-03-02", team: "writer", userId: writer.id },
  ]);
  await ctx.dispose();
});

test.beforeEach(async ({ page }) => {
  await pinToday(page, MONDAY);
});

test("my work lists this week's days with their passages", async ({ page }) => {
  await page.goto("/studio");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("這週你負責 2 天的靈修");
  await expect(page.getByText("主日 3/7 的信息是「復活的盼望」（林前15）。")).toBeVisible();

  const cards = page.getByRole("region", { name: "這次的稿件" }).getByRole("link");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("林前15:1-11");
  await expect(cards.nth(0)).toContainText("開始寫");
  await expect(cards.nth(1)).toContainText("詩23");
});

test("reads the passage, keeps notes, writes, and sends it for review", async ({ page }) => {
  await page.goto("/studio/my");
  await page.getByRole("region", { name: "這次的稿件" }).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/studio\/write\/2027-03-01$/);

  // ① Reading: pick the memory verse, write a note on a verse
  const verse10 = page.getByRole("button", { name: "林前15:10 的經文" });
  await verse10.click();
  await expect(verse10).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "設為背誦經文" }).click();
  await expect(page.getByText("已設為背誦經文")).toBeVisible();
  await expect(verse10).toContainText("背誦經文");

  await page.getByRole("textbox", { name: "筆記" }).fill("恩典不是徒然的");
  await page.getByRole("button", { name: "加入筆記" }).click();
  await expect(page.getByRole("region", { name: "筆記" })).toContainText("恩典不是徒然的");

  // ② Writing: the memory verse and the note come along
  await page.getByRole("group", { name: "模式" }).getByRole("link", { name: "寫作" }).click();
  await expect(page).toHaveURL(/\/compose$/);
  await expect(page.getByText("林前15:10 的經文", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "筆記" })).toContainText("恩典不是徒然的");

  await page.getByLabel("標題").fill("恩典使我成為今日的我");
  await expect(page.getByText(/草稿 · 已於 \d{2}:\d{2} 自動儲存/)).toBeVisible();

  acceptNextDialog(page);
  await page.getByRole("button", { name: "送出校閱" }).click();
  await expect(page).toHaveURL(/\/studio\/my$/);

  const card = page.getByRole("region", { name: "這次的稿件" }).getByRole("link").first();
  await expect(card).toContainText("恩典使我成為今日的我");
  await expect(card).toContainText("待校閱");
});
