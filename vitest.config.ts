import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests (lib/**/*.test.ts) and component tests (components/**/*.test.tsx,
// which opt into jsdom with a `@vitest-environment jsdom` comment). The
// Playwright e2e tests in e2e/ run separately with `yarn e2e`.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  esbuild: { jsx: "automatic" },
  test: {
    include: ["lib/**/*.test.ts", "components/**/*.test.tsx"],
    setupFiles: ["./test/setup.ts"],
  },
});
