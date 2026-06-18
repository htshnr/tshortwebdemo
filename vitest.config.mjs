import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": __dirname,
      // Next's server-only package throws in generic test runners; this keeps server modules importable.
      "server-only": path.join(__dirname, "test/mocks/server-only.js"),
    },
  },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: [
        "app/api/**/*.js",
        "app/cms/actions.js",
        "infra/**/*.mjs",
        "lib/**/*.js",
      ],
      exclude: ["**/*.test.*"],
    },
    environment: "node",
    globals: true,
    setupFiles: ["./test/setup.js"],
    // Infrastructure tests synthesize CDK, which can exceed Vitest's 5s default under load.
    testTimeout: 20_000,
  },
});
