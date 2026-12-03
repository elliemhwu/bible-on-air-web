import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test as setup } from "@playwright/test";
import { WEB_URL } from "./env.mjs";
import { adminLogin, api, createArticle, createStaff, setStage, uploadPng } from "./support/api";
import { AUTH_DIR, type Role, storageFor, storageState } from "./support/staff";

/**
 * One account per role, signed-in browser states for them, and a few
 * published days for the reader tests (11/24 – 11/26, a cover on 11/26).
 */
setup("accounts and published days", async () => {
  const ctx = await api();
  const admin = await adminLogin(ctx);
  const t = admin.accessToken;

  const people: Record<Role, Awaited<ReturnType<typeof createStaff>>> = {
    manager: await createStaff(ctx, t, "陳牧者", "manager@e2e.test", {}, true),
    writer: await createStaff(ctx, t, "林寫作", "writer@e2e.test", { writer: "member" }),
    reviewer: await createStaff(ctx, t, "王校稿", "reviewer@e2e.test", { reviewer: "member" }),
    imager: await createStaff(ctx, t, "張圖片", "imager@e2e.test", { image: "member" }),
    writerLead: await createStaff(ctx, t, "黃組長", "lead@e2e.test", { writer: "lead" }),
  };

  mkdirSync(AUTH_DIR, { recursive: true });
  writeFileSync(join(AUTH_DIR, "staff.json"), JSON.stringify(people, null, 2));
  for (const [role, person] of Object.entries(people)) {
    writeFileSync(storageFor(role as Role), JSON.stringify(storageState(WEB_URL, person.token, person.user)));
  }

  const cover = await uploadPng(ctx, t);
  const days = [
    await createArticle(ctx, t, "2026-11-24", "恩典的開始"),
    await createArticle(ctx, t, "2026-11-25", "恩典的延續"),
    await createArticle(ctx, t, "2026-11-26", "復活福音的恩典", { coverImageUrl: cover }),
  ];
  await setStage(ctx, t, days.map((d) => d.id), "publish");
  await ctx.dispose();
});
