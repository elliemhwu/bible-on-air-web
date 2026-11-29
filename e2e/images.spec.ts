import { expect, test } from "@playwright/test";
import { api, assign, createArticle, savePlan } from "./support/api";
import { staff, storageFor } from "./support/staff";
import { pinToday } from "./support/studio";

// The image editor's own week: 3/15 – 3/20/2027, with devotions on 3/15 and 3/16
const MONDAY = "2027-03-15";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

test.use({ storageState: storageFor("imager") });

test.beforeAll(async () => {
  const ctx = await api();
  const { manager, imager } = staff();
  await savePlan(ctx, manager.token, MONDAY, {
    days: ["林前15:1-11", "林前15:1-11", "詩23", "詩23", "路2:1-20", "路2:1-20"],
  });
  await createArticle(ctx, manager.token, "2027-03-15", "第一天");
  await createArticle(ctx, manager.token, "2027-03-16", "第二天");
  await assign(ctx, manager.token, [{ date: MONDAY, team: "image", userId: imager.id }]);
  await ctx.dispose();
});

test("uploads a day's image and saves the week", async ({ page }) => {
  await pinToday(page, MONDAY);
  await page.goto(`/studio/images/${MONDAY}`);

  // The memory verse is there to design the image from
  await expect(page.getByText("林前15:10 的經文").first()).toBeVisible();
  await expect(page.getByText(/還沒有圖片：/)).toContainText("3/15");

  await page.getByLabel("上傳 3/15 的圖片").setInputFiles({ name: "day1.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByAltText("3/15 的圖片")).toBeVisible();
  await page.getByRole("button", { name: "儲存" }).click();
  await expect(page.getByText("已儲存")).toBeVisible();

  await page.reload();
  await expect(page.getByAltText("3/15 的圖片")).toBeVisible();
  await expect(page.getByText(/還沒有圖片：/)).not.toContainText("3/15");
});
