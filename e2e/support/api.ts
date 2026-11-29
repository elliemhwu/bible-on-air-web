import { type APIRequestContext, request } from "@playwright/test";
import pg from "pg";
import { ADMIN, API_URL, DB, DB_NAME, PASSWORD } from "../env.mjs";

/**
 * Shortcuts straight to the API, for preparing data a test is not about
 * (accounts, articles in a given state). What a test is about goes through the UI.
 */
export const PUB = "bible-on-air";
const V1 = `${API_URL}/api/v1`;

export type Teams = Partial<Record<"writer" | "reviewer" | "image", "member" | "lead">>;
export type Staff = { id: string; name: string; email: string; password: string; token: string; user: unknown };

export async function api(): Promise<APIRequestContext> {
  return request.newContext();
}

async function ok<T>(res: Awaited<ReturnType<APIRequestContext["get"]>>): Promise<T> {
  if (!res.ok()) throw new Error(`${res.url()} → ${res.status()} ${await res.text()}`);
  return (res.status() === 204 ? undefined : await res.json()) as T;
}

export async function login(ctx: APIRequestContext, email: string, password: string) {
  return ok<{ accessToken: string; user: unknown }>(await ctx.post(`${V1}/auth/login`, { data: { email, password } }));
}

export const adminLogin = (ctx: APIRequestContext) => login(ctx, ADMIN.email, ADMIN.password);

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Invites someone (as the admin) and accepts the invitation */
export async function createStaff(
  ctx: APIRequestContext,
  adminToken: string,
  name: string,
  email: string,
  teams: Teams,
  admin = false,
): Promise<Staff> {
  const invited = await ok<{ user: { id: string }; inviteToken: string }>(
    await ctx.post(`${V1}/magazines/${PUB}/users`, { headers: auth(adminToken), data: { name, email, teams, admin } }),
  );
  const session = await ok<{ accessToken: string; user: unknown }>(
    await ctx.post(`${V1}/auth/invite/${invited.inviteToken}`, { data: { password: PASSWORD } }),
  );
  return { id: invited.user.id, name, email, password: PASSWORD, token: session.accessToken, user: session.user };
}

/** Only invites: the account stays "invited" and the token is returned */
export async function inviteOnly(ctx: APIRequestContext, adminToken: string, name: string, email: string, teams: Teams) {
  return ok<{ user: { id: string }; inviteToken: string }>(
    await ctx.post(`${V1}/magazines/${PUB}/users`, { headers: auth(adminToken), data: { name, email, teams } }),
  );
}

export async function setStatus(ctx: APIRequestContext, adminToken: string, id: string, status: "active" | "disabled") {
  return ok(await ctx.patch(`${V1}/magazines/${PUB}/users/${id}`, { headers: auth(adminToken), data: { status } }));
}

const COR = { abbrZh: "林前", zh: "哥林多前書", en: "1 Corinthians", abbrEn: "1Co" };

/** A complete daily devotional (passages from the cached chapters) */
export function dailyBlocks(opts: { questions?: string[]; devotion?: string } = {}) {
  return [
    { order: 1, type: "verse", content: { ranges: [{ ...COR, chapterStart: 15, verseStart: 1, verseEnd: 11 }] } },
    { order: 2, type: "questions", subheading: "觀察與思想", content: { items: opts.questions ?? ["保羅傳的福音是什麼？", "你怎麼回應？"] } },
    { order: 3, type: "richtext", subheading: "今日靈修", content: { html: `<p>${opts.devotion ?? "神的恩典使保羅成為今日的他。"}</p>` } },
    {
      order: 4,
      type: "verse",
      subheading: "背誦經文",
      content: { ranges: [{ ...COR, chapterStart: 15, verseStart: 10 }], displayMode: "inline" },
    },
    { order: 5, type: "richtext", subheading: "回應與禱告", content: { html: "<p>主啊，願祢的恩典不徒然臨到我。</p>" } },
  ];
}

export async function createArticle(
  ctx: APIRequestContext,
  token: string,
  date: string,
  title: string,
  opts: { coverImageUrl?: string; questions?: string[]; devotion?: string } = {},
) {
  const article = await ok<{ id: string }>(
    await ctx.post(`${V1}/magazines/${PUB}/articles`, {
      headers: auth(token),
      data: { date, title, blocks: dailyBlocks(opts) },
    }),
  );
  if (opts.coverImageUrl) {
    await ok(
      await ctx.patch(`${V1}/magazines/${PUB}/articles/${date}`, {
        headers: auth(token),
        data: { coverImageUrl: opts.coverImageUrl },
      }),
    );
  }
  return article;
}

export async function setStage(
  ctx: APIRequestContext,
  token: string,
  ids: string[],
  stage: "submit" | "review" | "publish" | "unpublish",
) {
  return ok(await ctx.post(`${V1}/magazines/${PUB}/articles/batch-${stage}`, { headers: auth(token), data: { ids } }));
}

export async function uploadPng(ctx: APIRequestContext, token: string): Promise<string> {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    "base64",
  );
  const res = await ok<{ url: string }>(
    await ctx.post(`${V1}/uploads/images`, {
      headers: auth(token),
      multipart: { file: { name: "cover.png", mimeType: "image/png", buffer: png } },
    }),
  );
  return res.url;
}

export async function resetTokenFor(email: string): Promise<string> {
  const db = new pg.Client({ ...DB, database: DB_NAME });
  await db.connect();
  const { rows } = await db.query('SELECT "resetToken" FROM users WHERE email = $1', [email]);
  await db.end();
  return rows[0]?.resetToken;
}

/** The week's plan: Sunday theme and the six days' passages (Monday – Saturday) */
export async function savePlan(
  ctx: APIRequestContext,
  token: string,
  weekStart: string,
  plan: { sundayTheme?: string; sundayPassage?: string; days: string[] },
) {
  return ok(
    await ctx.put(`${V1}/magazines/${PUB}/plans/${weekStart}`, {
      headers: auth(token),
      data: { ...plan, days: plan.days.map((ref) => ({ ref })) },
    }),
  );
}

export async function assign(
  ctx: APIRequestContext,
  token: string,
  items: { date: string; team: "writer" | "reviewer" | "image"; userId: string | null }[],
) {
  return ok(await ctx.put(`${V1}/magazines/${PUB}/assignments`, { headers: auth(token), data: { items } }));
}
