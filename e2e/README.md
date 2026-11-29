# End-to-end tests

Playwright drives this app in a real browser against the real API
(`../bible-on-air-api`, or `E2E_API_DIR`) and a database of their own,
`boa_e2e_web`, which is **wiped on every run**.

```bash
yarn playwright install chromium   # once
yarn e2e                           # all tests, desktop + phone
yarn e2e reader                    # one file
yarn e2e --ui                      # watch them run
```

`yarn e2e` starts both servers itself (API on 3201, web on 3200, its own
`.next-e2e` build folder), so it can run next to your dev servers. The
database connection comes from the API's `.env` (or `DB_HOST`, `DB_PORT`,
`DB_USERNAME`, `DB_PASSWORD`).

- `global.setup.ts` creates one account per role and a few published days.
- `support/api.ts` prepares data straight through the API; what a test is
  about goes through the UI.
- Each studio spec pins the browser clock to its own week in 2027
  (`support/studio.ts`), so specs never see each other's data and do not
  depend on today's date.
- Verses come from a pre-filled verse cache (`verses.mjs`): use passages from
  those chapters so nothing calls the real Bible service.

In CI (`.github/workflows/ci.yml`, job `e2e`) the API is checked out from the
branch with the same name when it exists, otherwise `main`, and Postgres runs
as a service. A failed run uploads `playwright-report/` and `test-results/`.
