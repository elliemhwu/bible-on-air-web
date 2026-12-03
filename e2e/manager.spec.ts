import { expect, test } from "@playwright/test";
import { adminLogin, api, createArticle, createStaff, setStage } from "./support/api";
import { storageFor } from "./support/staff";
import { acceptNextDialog, pinToday } from "./support/studio";

// The manager's own weeks: 3/22/2027 (publishing) and 4/5/2027 (plans, assignments)
const PUBLISH_WEEK = "2027-03-22";

test.use({ storageState: storageFor("manager") });

test.beforeEach(async ({ page }) => {
  await pinToday(page, PUBLISH_WEEK);
});

test.describe("同工與權限", () => {
  test("invites someone, who joins from the invitation link", async ({ page, browser }) => {
    const email = `invited-${Date.now()}@e2e.test`;
    await page.goto("/studio/users");
    await page.getByRole("button", { name: "＋ 新增同工" }).click();
    await page.getByLabel("名字").fill("李新人");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("group", { name: "寫作組的角色" }).getByRole("button", { name: "同工" }).click();
    await page.getByRole("button", { name: "寄出邀請" }).click();

    // No mail server in tests: the link is shown to pass on by hand
    const link = page.getByLabel("邀請連結");
    await expect(link).toHaveValue(/\/invite\/[\w-]+$/);
    const url = await link.inputValue();
    const row = page.getByRole("region", { name: "寫作組" }).getByRole("button", { name: /李新人/ });
    await expect(row).toContainText("邀請中");

    const newcomer = await browser.newContext();
    const p = await newcomer.newPage();
    await p.goto(url);
    await expect(p.getByRole("heading", { name: "李新人，歡迎加入" })).toBeVisible();
    await p.getByLabel("密碼（至少 8 個字元）").fill("newcomer-pass");
    await p.getByLabel("再輸入一次").fill("newcomer-pass");
    await p.getByRole("button", { name: "設定密碼並登入" }).click();
    await expect(p).toHaveURL(/\/studio/);
    await newcomer.close();

    await page.reload();
    await expect(row).toContainText("已加入");
  });

  test("disables an account", async ({ page }) => {
    const ctx = await api();
    const admin = await adminLogin(ctx);
    await createStaff(ctx, admin.accessToken, "要停用的人", `off-${Date.now()}@e2e.test`, { image: "member" });
    await ctx.dispose();

    await page.goto("/studio/users");
    await page.getByRole("button", { name: /要停用的人/ }).first().click();
    acceptNextDialog(page);
    await page.getByRole("button", { name: "停用帳號" }).click();
    await expect(page.getByRole("button", { name: "重新啟用帳號" })).toBeVisible();
    await expect(page.getByRole("button", { name: /要停用的人/ }).first()).toContainText("已停用");
  });
});

test.describe("team lead", () => {
  test.use({ storageState: storageFor("writerLead") });

  test("can change only the team they lead", async ({ page }) => {
    await page.goto("/studio/users");
    await page.getByRole("button", { name: /林寫作/ }).first().click();
    await expect(page.getByRole("group", { name: "寫作組的角色" }).getByRole("button", { name: "同工" })).toBeEnabled();
    await expect(page.getByRole("group", { name: "校稿組的角色" }).getByRole("button", { name: "同工" })).toBeDisabled();
    await expect(page.getByRole("switch", { name: "牧者（管理者）" })).toBeDisabled();
  });
});

test("assigns a reviewer to a week", async ({ page }) => {
  await page.goto("/studio/assign?year=2027");
  await page.getByRole("tab", { name: "校稿" }).click();

  // The roster is who can be picked (reviewers are on it already)
  await expect(page.getByLabel("從名單移除 王校稿")).toBeVisible();

  const slot = page.getByLabel("4/5 起的校稿同工");
  await slot.selectOption({ label: "王校稿" });
  await page.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(page.getByText("已儲存")).toBeVisible();

  await page.reload();
  await page.getByRole("tab", { name: "校稿" }).click();
  await expect(page.getByLabel("4/5 起的校稿同工").locator("option:checked")).toHaveText("王校稿");
});

test("plans a Sunday's sermon, saved when leaving the row", async ({ page }) => {
  await page.goto("/studio/plan/sermons?year=2027");
  await page.getByLabel("4/11 講道主題").fill("福音的大能");
  await page.getByLabel("4/11 主日經文").fill("羅1:16-17");
  await page.getByLabel("4/11 節期與備註").fill("復活節後第一主日");
  await page.getByLabel("4/18 講道主題").click();
  await expect(page.getByText("已儲存").first()).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("4/11 講道主題")).toHaveValue("福音的大能");
  await expect(page.getByLabel("4/11 主日經文")).toHaveValue("羅1:16-17");
});

test("publishes the week's reviewed devotions, which readers can then open", async ({ page }) => {
  const ctx = await api();
  const admin = await adminLogin(ctx);
  const reviewed = await createArticle(ctx, admin.accessToken, "2027-03-22", "已校閱的一天");
  const draft = await createArticle(ctx, admin.accessToken, "2027-03-23", "還在寫的一天");
  await setStage(ctx, admin.accessToken, [reviewed.id], "submit");
  await setStage(ctx, admin.accessToken, [reviewed.id], "review");
  await ctx.dispose();

  await page.goto(`/studio?week=${PUBLISH_WEEK}`);
  await expect(page.getByRole("region", { name: "本週進度" })).toContainText("校閱1 / 6");

  page.once("dialog", (d) => {
    expect(d.message()).toContain("發布本週 1 篇已校閱的靈修？");
    void d.accept();
  });
  await page.getByRole("button", { name: "發布本週（1）" }).click();
  await expect(page.getByText("已發布 1 篇")).toBeVisible();

  await page.goto("/2027-03-22");
  await expect(page.getByRole("heading", { level: 1, name: "已校閱的一天" })).toBeVisible();
  const notYet = await page.goto("/2027-03-23");
  expect(notYet?.status()).toBe(404);
  void draft;
});
