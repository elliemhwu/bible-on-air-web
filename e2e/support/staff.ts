import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Staff } from "./api";

/** Accounts made by global.setup.ts, one per role */
export type Role = "manager" | "writer" | "reviewer" | "imager" | "writerLead";

export const AUTH_DIR = join(__dirname, "..", ".auth");
export const storageFor = (role: Role) => join(AUTH_DIR, `${role}.json`);

export function staff(): Record<Role, Staff> {
  return JSON.parse(readFileSync(join(AUTH_DIR, "staff.json"), "utf8"));
}

/** A signed-in browser for that role: the app keeps its session in localStorage */
export function storageState(origin: string, token: string, user: unknown) {
  return {
    cookies: [],
    origins: [{ origin, localStorage: [{ name: "boa_access_token", value: JSON.stringify({ token, user }) }] }],
  };
}
