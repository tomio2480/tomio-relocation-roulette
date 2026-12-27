import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const VIDEO_TIMEOUT = 60_000;

declare global {
  // 共有画面は OS のもので操作できないため，渡されたファイルをここへ控える．
  var sharedFiles: { name: string; type: string; size: number }[];
  var sharedText: string;
  var refusals: number;
}

async function stubShare(page: Page, refusals: number): Promise<void> {
  await page.addInitScript((count) => {
    globalThis.sharedFiles = [];
    globalThis.refusals = count;
    navigator.canShare = () => true;
    navigator.share = ({ files = [], text = "" } = {}) => {
      if (globalThis.refusals > 0) {
        globalThis.refusals -= 1;
        return Promise.reject(new DOMException("", "NotAllowedError"));
      }
      globalThis.sharedFiles = files.map(({ name, type, size }) => ({ name, type, size }));
      globalThis.sharedText = text;
      return Promise.resolve();
    };
  }, refusals);
}

async function drawOnce(page: Page): Promise<void> {
  await page.goto("./");
  await page.locator("#spin").click();
  await page.locator("#skip").click();
  await expect(page.locator("#share")).toBeVisible();
}

test.describe("パソコン", () => {
  test.skip(({ isMobile }) => isMobile);

  test("途中で止めた回も，最初から結果を 3 秒映すまでの MP4 として保存できる", async ({ page }) => {
    test.setTimeout(VIDEO_TIMEOUT * 1.5);
    await drawOnce(page);
    await expect(page.getByRole("link", { name: "X に再生リンクを投稿" })).toBeVisible();
    await expect(page.getByRole("button", { name: "動画を共有" })).toBeHidden();
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: VIDEO_TIMEOUT }),
      page.getByRole("button", { name: "動画を保存" }).click(),
    ]);
    await expect(page.getByText("動画を保存しました")).toBeVisible();
    expect(download.suggestedFilename()).toMatch(/^next-town-roulette-\d{5}-\d{5}\.mp4$/);
    const video = (await readFile(await download.path())).toString("base64");
    // 公開版の CSP は動画の読み込みを許さないため，別のページで開く．
    const viewer = await page.context().newPage();
    const seconds = await viewer.evaluate(async (data) => {
      const element = document.createElement("video");
      element.src = `data:video/mp4;base64,${data}`;
      await new Promise((resolve, reject) => {
        element.onloadeddata = resolve;
        element.onerror = reject;
      });
      return element.duration;
    }, video);
    expect(seconds).toBeGreaterThan(19.3);
    expect(seconds).toBeLessThan(19.5);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });

  test("作成中に次を回すと，前の回の動画は保存されない", async ({ page }) => {
    await drawOnce(page);
    let downloads = 0;
    page.on("download", () => (downloads += 1));
    await page.locator("#save-video").click();
    await expect(page.locator("#save-video")).toContainText("動画を作成中");
    await page.locator("#spin").click();
    await page.locator("#skip").click();
    await expect(page.locator("#save-video")).toHaveText("動画を保存");
    await expect(page.locator("#share-message")).toBeEmpty();
    expect(downloads).toBe(0);

    test.setTimeout(VIDEO_TIMEOUT * 1.5);
    await page.locator("#save-video").click();
    await expect(page.locator("#save-video")).toContainText("動画を作成中");
    await expect(page.getByText("動画を保存しました")).toBeVisible({ timeout: VIDEO_TIMEOUT });
    await expect(page.locator("#save-video")).toHaveText("動画を保存");
    await expect.poll(() => downloads).toBe(1);
  });
});

test.describe("スマートフォン", () => {
  test.skip(({ isMobile }) => !isMobile);

  test("動画のファイルと投稿文を共有画面へ渡す", async ({ page }) => {
    test.setTimeout(VIDEO_TIMEOUT * 1.5);
    await stubShare(page, 0);
    await drawOnce(page);
    // 動画を作れるかの判定は，端末の負荷が高いと数秒かかる．
    await expect(page.locator("#share-video")).toBeVisible({ timeout: VIDEO_TIMEOUT });
    await expect(page.locator("#post-link")).toBeHidden();
    await expect(page.locator("#save-video")).toBeHidden();
    await page.locator("#share-video").click();
    await page.waitForFunction(() => globalThis.sharedFiles.length === 1, null, {
      timeout: VIDEO_TIMEOUT,
    });
    const [file] = await page.evaluate(() => globalThis.sharedFiles);
    expect(file?.type).toBe("video/mp4");
    expect(file?.size).toBeGreaterThan(100_000);
    expect(await page.evaluate(() => globalThis.sharedText)).toMatch(
      /^2027-02-01 以降のわたしの居住地は.+ #どこに住みどこへ出勤するか決めてあげます http.+#replay=\w+$/,
    );
  });

  test("作成に時間がかかって共有画面を開けないときは，もう一度押すとすぐ開く", async ({ page }) => {
    test.setTimeout(VIDEO_TIMEOUT * 1.5);
    await stubShare(page, 1);
    await drawOnce(page);
    await page.locator("#share-video").click();
    await expect(page.getByText("もう一度押すと，共有先を選べます")).toBeVisible({
      timeout: VIDEO_TIMEOUT,
    });
    await page.locator("#share-video").click();
    await page.waitForFunction(() => globalThis.sharedFiles.length === 1, null, { timeout: 1000 });
  });
});
