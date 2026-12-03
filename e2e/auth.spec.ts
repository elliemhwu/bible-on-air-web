import { expect, type Page, test } from "@playwright/test";
import { PASSWORD } from "./env.mjs";
import { adminLogin, api, createStaff, inviteOnly, resetTokenFor, setStatus } from "./support/api";

/** Each test makes its own account, so changing passwords or disabling it touches no one else */
let n = 0;
const unique = (label: string) => `${label}-${Date.now()}-${n++}@e2e.test`;

async function fillLogin(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("電子郵件").fill(email);
  await page.getByLabel("密碼").fill(password);
  await page.getByRole("button", { name: "登入" }).click();
}

test.describe("auth", () => {
  test("signs in, reaches the studio, and signs out from the account menu", async ({ page }) => {
    const ctx = await api();
    const admin = await adminLogin(ctx);
    const person = await createStaff(ctx, admin.accessToken, "登入測試", unique("login"), { writer: "member" });

    await fillLogin(page, person.email, PASSWORD);
    await expect(page).toHaveURL(/\/\d{4}-\d{2}-\d{2}$/);

    await page.goto("/studio");
    await page.getByLabel("帳號選單").click();
    await expect(page.getByText(person.email)).toBeVisible();
    await page.getByRole("button", { name: "登出" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/studio");
    await expect(page).toHaveURL(/\/login/);
    await ctx.dispose();
  });

  test("says when the password is wrong", async ({ page }) => {
    const ctx = await api();
    const admin = await adminLogin(ctx);
    const person = await createStaff(ctx, admin.accessToken, "密碼錯誤", unique("wrong"), {});

    await fillLogin(page, person.email, "not-the-password");
    await expect(page.getByText(/密碼/).and(page.locator("p.text-danger"))).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    await ctx.dispose();
  });

  test("tells a disabled account why it cannot sign in", async ({ page }) => {
    const ctx = await api();
    const admin = await adminLogin(ctx);
    const person = await createStaff(ctx, admin.accessToken, "已停用", unique("disabled"), {});
    await setStatus(ctx, admin.accessToken, person.id, "disabled");

    await fillLogin(page, person.email, PASSWORD);
    await expect(page.getByText("這個帳號已停用，如需恢復請聯絡管理者")).toBeVisible();
    await ctx.dispose();
  });

  test("accepts an invitation by setting a password", async ({ page }) => {
    const ctx = await api();
    const admin = await adminLogin(ctx);
    const email = unique("invite");
    const { inviteToken } = await inviteOnly(ctx, admin.accessToken, "新同工", email, { reviewer: "member" });

    await page.goto(`/invite/${inviteToken}`);
    await expect(page.getByRole("heading", { name: "新同工，歡迎加入" })).toBeVisible();
    await page.getByLabel("密碼（至少 8 個字元）").fill("short");
    await page.getByLabel("再輸入一次").fill("short");
    await page.getByRole("button", { name: "設定密碼並登入" }).click();
    await expect(page.getByText("密碼至少要 8 個字元")).toBeVisible();

    await page.getByLabel("密碼（至少 8 個字元）").fill("welcome-aboard");
    await page.getByLabel("再輸入一次").fill("welcome-aboard");
    await page.getByRole("button", { name: "設定密碼並登入" }).click();
    await expect(page).toHaveURL(/\/studio/);

    // The link works once
    await page.goto(`/invite/${inviteToken}`);
    await expect(page.getByRole("heading", { name: "邀請連結無效或已過期" })).toBeVisible();
    await ctx.dispose();
  });

  test("resets a forgotten password from the emailed link", async ({ page }) => {
    const ctx = await api();
    const admin = await adminLogin(ctx);
    const person = await createStaff(ctx, admin.accessToken, "忘記密碼", unique("forgot"), {});

    await page.goto("/login");
    await page.getByRole("link", { name: "忘記密碼？" }).click();
    // Let the page finish loading, or hydration empties what was typed
    await expect(page).toHaveURL(/\/forgot-password$/);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("電子郵件").fill(person.email);
    await page.getByRole("button", { name: "寄出重設連結" }).click();
    await expect(page.getByRole("status")).toContainText("我們已經寄出重設密碼的信");

    const token = await resetTokenFor(person.email);
    expect(token).toBeTruthy();
    await page.goto(`/reset/${token}`);
    await expect(page.getByText(`帳號：${person.email}`)).toBeVisible();
    await page.getByLabel("新密碼（至少 8 個字元）").fill("a-brand-new-one");
    await page.getByLabel("再輸入一次").fill("a-brand-new-one");
    await page.getByRole("button", { name: "更新密碼並登入" }).click();
    await expect(page).toHaveURL(/\/studio/);

    await page.evaluate(() => localStorage.clear());
    await fillLogin(page, person.email, "a-brand-new-one");
    await expect(page).toHaveURL(/\/\d{4}-\d{2}-\d{2}$/);
    await ctx.dispose();
  });

  test("changes name and password on the profile page", async ({ page }) => {
    const ctx = await api();
    const admin = await adminLogin(ctx);
    const person = await createStaff(ctx, admin.accessToken, "舊名字", unique("profile"), {});

    await fillLogin(page, person.email, PASSWORD);
    await expect(page).toHaveURL(/\/\d{4}-\d{2}-\d{2}$/);
    await page.goto("/studio/profile");

    await page.getByLabel("名字").fill("新名字");
    await page.getByRole("button", { name: "儲存", exact: true }).click();
    await expect(page.getByText("已儲存")).toBeVisible();
    await page.getByLabel("帳號選單").click();
    await expect(page.getByLabel("帳號選單")).toContainText("新名字");
    await page.getByLabel("帳號選單").click();

    await page.getByLabel("目前的密碼").fill(PASSWORD);
    await page.getByLabel("新密碼（至少 8 個字元）").fill("changed-password");
    await page.getByLabel("再輸入一次新密碼").fill("changed-password");
    await page.getByRole("button", { name: "更新密碼" }).click();
    await expect(page.getByText("密碼已更新")).toBeVisible();

    await page.evaluate(() => localStorage.clear());
    await fillLogin(page, person.email, "changed-password");
    await expect(page).toHaveURL(/\/\d{4}-\d{2}-\d{2}$/);
    await ctx.dispose();
  });
});
