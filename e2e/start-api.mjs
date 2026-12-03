// Starts the API for the e2e tests on a fresh database: wipes boa_e2e_web,
// builds the API, runs its migrations and seed (the admin account), fills
// the verse cache so no Bible lookup goes to the network, then serves.
import { execFileSync, spawn } from "node:child_process";
import pg from "pg";
import { API_DIR, apiEnv, DB, DB_NAME } from "./env.mjs";
import { CACHED_CHAPTERS } from "./verses.mjs";

if (!/^boa_e2e\w*$/.test(DB_NAME)) throw new Error(`Refusing to wipe "${DB_NAME}": e2e databases are named boa_e2e…`);

async function resetDatabase() {
  const admin = new pg.Client({ ...DB, database: "postgres" });
  await admin.connect();
  const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [DB_NAME]);
  if (!rowCount) await admin.query(`CREATE DATABASE "${DB_NAME}"`);
  await admin.end();

  const db = new pg.Client({ ...DB, database: DB_NAME });
  await db.connect();
  await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await db.end();
}

async function fillVerseCache() {
  const db = new pg.Client({ ...DB, database: DB_NAME });
  await db.connect();
  for (const { abbrZh, chapter, verses } of CACHED_CHAPTERS) {
    for (let verse = 1; verse <= verses; verse++) {
      await db.query(
        `INSERT INTO verse_cache ("abbrZh", chapter, verse, text, version) VALUES ($1, $2, $3, $4, 'unv')`,
        [abbrZh, chapter, verse, `${abbrZh}${chapter}:${verse} 的經文`],
      );
    }
  }
  await db.end();
}

const run = (cmd, args) => execFileSync(cmd, args, { cwd: API_DIR, env: apiEnv, stdio: "inherit" });

await resetDatabase();
if (!process.env.E2E_SKIP_API_BUILD) run("yarn", ["build"]);
run("node", ["node_modules/typeorm/cli.js", "migration:run", "-d", "dist/database/data-source.js"]);
run("node", ["dist/database/seeds/run-seed.js"]);
await fillVerseCache();

const api = spawn("node", ["dist/main.js"], { cwd: API_DIR, env: apiEnv, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => api.kill(signal));
api.on("exit", (code) => process.exit(code ?? 0));
