// Settings shared by the e2e server script and the Playwright tests.
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export const API_DIR = resolve(process.env.E2E_API_DIR ?? "../bible-on-air-api");
export const API_PORT = Number(process.env.E2E_API_PORT ?? 3201);
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3200);
export const API_URL = `http://localhost:${API_PORT}`;
export const WEB_URL = `http://localhost:${WEB_PORT}`;

/** Its own database, emptied on every run: never point it at real data */
export const DB_NAME = process.env.E2E_DB_DATABASE ?? "boa_e2e_web";

export const ADMIN = { email: "admin@e2e.test", password: "admin-e2e-pass", name: "E2E 牧者" };
export const PASSWORD = "e2e-password";

/** KEY=value lines of the API's .env, so a local run reuses its database connection */
function apiDotEnv() {
  const file = join(API_DIR, ".env");
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .map((l) => l.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2].replace(/^(['"])(.*)\1$/, "$2")]),
  );
}

const fromApi = apiDotEnv();
const pick = (key, fallback) => process.env[key] ?? fromApi[key] ?? fallback;

export const DB = {
  host: pick("DB_HOST", "localhost"),
  port: Number(pick("DB_PORT", 5432)),
  user: pick("DB_USERNAME", "postgres"),
  password: pick("DB_PASSWORD", "password"),
};

/** Environment of the API process under test */
export const apiEnv = {
  ...process.env,
  NODE_ENV: "test",
  PORT: String(API_PORT),
  DB_HOST: DB.host,
  DB_PORT: String(DB.port),
  DB_USERNAME: DB.user,
  DB_PASSWORD: DB.password,
  DB_DATABASE: DB_NAME,
  DB_SYNCHRONIZE: "false",
  JWT_SECRET: pick("JWT_SECRET", "e2e-secret"),
  ADMIN_EMAIL: ADMIN.email,
  ADMIN_PASSWORD: ADMIN.password,
  ADMIN_NAME: ADMIN.name,
  WEB_BASE_URL: WEB_URL,
  UPLOAD_DIR: join(tmpdir(), "boa-e2e-web-uploads"),
  // Invitations and reset links are logged, and invitations return their token
  SMTP_HOST: "",
  LEGACY_SITE_URL: "http://localhost:9/legacy",
};
