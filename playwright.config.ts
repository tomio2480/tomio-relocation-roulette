import { defineConfig, devices } from "@playwright/test";

const BASE_PATH = "/tomio-relocation-roulette/";
const HIDDEN_PORT = 4173;
const ANNOUNCED_PORT = 4174;

const url = (port: number): string => `http://localhost:${port}${BASE_PATH}`;

/** 発表の有無で配信物が変わるため，2 通りをビルドして別々に配信する． */
function server(port: number, outDir: string, env: Record<string, string>) {
  return {
    // Vite は同じプロジェクトでの多重起動を止めるが，ここでは出力先もポートも分けた意図的な並行なので従わない．
    command: `npx vite build --bypass-lock --outDir ${outDir} && npx vite preview --bypass-lock --outDir ${outDir} --port ${port} --strictPort`,
    env,
    url: url(port),
    reuseExistingServer: false,
    timeout: 120_000,
  };
}

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: "list",
  use: { trace: "retain-on-failure" },
  projects: [
    {
      name: "hidden-mobile",
      testMatch: "hidden.spec.ts",
      use: { ...devices["Pixel 7"], baseURL: url(HIDDEN_PORT) },
    },
    {
      name: "hidden-desktop",
      testMatch: "hidden.spec.ts",
      use: { ...devices["Desktop Chrome"], baseURL: url(HIDDEN_PORT) },
    },
    {
      name: "share-mobile",
      testMatch: "share.spec.ts",
      use: { ...devices["Pixel 7"], baseURL: url(HIDDEN_PORT) },
    },
    {
      name: "share-desktop",
      testMatch: "share.spec.ts",
      use: { ...devices["Desktop Chrome"], baseURL: url(HIDDEN_PORT) },
    },
    // 同梱の Chromium は使わない．H.264 の符号化が入っていないためである．
    {
      name: "video-mobile",
      testMatch: "video.spec.ts",
      use: { ...devices["Pixel 7"], channel: "chrome", baseURL: url(HIDDEN_PORT) },
    },
    {
      name: "video-desktop",
      testMatch: "video.spec.ts",
      use: { ...devices["Desktop Chrome"], channel: "chrome", baseURL: url(HIDDEN_PORT) },
    },
    {
      name: "announced-mobile",
      testMatch: "announced.spec.ts",
      use: { ...devices["Pixel 7"], baseURL: url(ANNOUNCED_PORT) },
    },
    {
      name: "announced-desktop",
      testMatch: "announced.spec.ts",
      use: { ...devices["Desktop Chrome"], baseURL: url(ANNOUNCED_PORT) },
    },
  ],
  webServer: [
    server(HIDDEN_PORT, "dist/e2e-hidden", { NEXT_HOME: "", NEXT_WORKPLACE: "" }),
    // 検査用の値．実際の移住先と勤務地ではない．
    server(ANNOUNCED_PORT, "dist/e2e-announced", {
      NEXT_HOME: "沖縄県与那国町",
      NEXT_WORKPLACE: "東京都小笠原村",
    }),
  ],
});
