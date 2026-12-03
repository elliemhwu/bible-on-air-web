import { expect, test } from "@playwright/test";
import { api, assign, createArticle, savePlan, setStage } from "./support/api";
import { staff, storageFor } from "./support/staff";
import { pinToday } from "./support/studio";

// The reviewer's own week: 3/8 – 3/13/2027; 林寫作 has sent 3/8 for review
const MONDAY = "2027-03-08";

test.use({ storageState: storageFor("reviewer") });

test.beforeAll(async () => {
  const ctx = await api();
  const { manager, writer, reviewer } = staff();
  await savePlan(ctx, manager.token, MONDAY, {
    days: ["林前15:1-11", "詩23", "路1:1-25", "路1:26-38", "路1:39-56", "路2:1-20"],
  });
  await assign(ctx, manager.token, [
    { date: "2027-03-08", team: "writer", userId: writer.id },
    { date: "2027-03-08", team: "reviewer", userId: reviewer.id },
  ]);
  const article = await createArticle(ctx, writer.token, "2027-03-08", "未校稿的標題");
  await setStage(ctx, writer.token, [article.id], "submit");
  await ctx.dispose();
});

test("edits a submitted devotion, leaves a message, and signs it off", async ({ page, browser }) => {
  await pinToday(page, MONDAY);
  await page.goto(`/studio/review?week=${MONDAY}`);

  const days = page.getByRole("navigation", { name: "本週稿件" });
  await days.getByRole("button", { name: /^3\/8/ }).click();
  await expect(page.getByText("寫作同工：林寫作 · 點文字就能直接修改")).toBeVisible();

  await page.getByLabel("標題").fill("校稿後的標題");
  await expect(page.getByText("· 修改已儲存")).toBeVisible();

  await page.getByRole("button", { name: "留話給寫作同工" }).click();
  await page.getByLabel("留話內容").fill("第二段可以再短一點");
  await page.getByRole("button", { name: "送出", exact: true }).click();
  await expect(page.getByText("· 已留話給寫作同工")).toBeVisible();
  await expect(page.getByRole("region", { name: "留話" })).toContainText("第二段可以再短一點");

  await page.getByRole("button", { name: "標記已校閱" }).click();
  await expect(page.getByText("✓ 已校閱")).toBeVisible();

  // The writer sees the change and the message when they open the day
  const writer = await browser.newContext({ storageState: storageFor("writer") });
  const writerPage = await writer.newPage();
  await pinToday(writerPage, MONDAY);
  await writerPage.goto("/studio/write/2027-03-08/compose");
  await expect(writerPage.getByLabel("標題")).toHaveValue("校稿後的標題");
  await expect(writerPage.getByRole("region", { name: "校稿同工留話" })).toContainText("第二段可以再短一點");
  await writer.close();
});
