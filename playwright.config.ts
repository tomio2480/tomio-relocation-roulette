import { defineConfig, devices } from "@playwright/test";

const BASE_PATH = "/tomio-relocation-roulette/";
const PORT = 4173;
const OUT_DIR = "dist/e2e";
const baseURL = `http://localhost:${PORT}${BASE_PATH}`;

const phone = { ...devices["Pixel 7"], baseURL };
const desktop = { ...devices["Desktop Chrome"], baseURL };
const pages = /(fixed|ogp|random|share)\.spec\.ts$/;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: "list",
  use: { trace: "retain-on-failure" },
  projects: [
    { name: "mobile", testMatch: pages, use: phone },
    { name: "desktop", testMatch: pages, use: desktop },
    // 同梱の Chromium は使わない．H.264 の符号化が入っていないためである．
    { name: "video-mobile", testMatch: "video.spec.ts", use: { ...phone, channel: "chrome" } },
    { name: "video-desktop", testMatch: "video.spec.ts", use: { ...desktop, channel: "chrome" } },
  ],
  webServer: {
    // Vite は同じプロジェクトでの多重起動を止めるが，出力先もポートも開発用と分けているので従わない．
    command: `npx vite build --bypass-lock --outDir ${OUT_DIR} && npx vite preview --bypass-lock --outDir ${OUT_DIR} --port ${PORT} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
