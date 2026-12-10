import { defineConfig, loadEnv } from "vite";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 30000,
    hookTimeout: 30000,
    env: loadEnv("test", process.cwd(), ""),
  },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
