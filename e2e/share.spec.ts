import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

async function drawOnce(page: Page): Promise<string[]> {
  await page.locator("#spin").click();
  await page.locator("#skip").click();
  await expect(page.locator("#share")).toBeVisible();
  return page.locator("#results dd").allTextContents();
}

/** 投稿画面へ渡す再生リンクを取り出す． */
async function replayUrl(page: Page): Promise<string> {
  const href = await page.locator("#post-link").getAttribute("href");
  return new URL(href ?? "").searchParams.get("url") ?? "";
}

test.describe("再生リンク", () => {
  // 動画を共有できる端末では再生リンクを出さないため，作れない端末として確かめる．
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Reflect.deleteProperty(globalThis, "VideoEncoder");
    });
    await page.goto("./");
  });

  test("回す前と回転中には，共有の欄を出さない", async ({ page }) => {
    await expect(page.locator("#share")).toBeHidden();
    await drawOnce(page);
    await page.locator("#spin").click();
    await expect(page.locator("#share")).toBeHidden();
  });

  test("X の投稿画面へ，決まった文と再生リンクを渡す", async ({ page }) => {
    const [home, workplace] = await drawOnce(page);
    const link = page.getByRole("link", { name: "X に再生リンクを投稿" });
    const url = new URL((await link.getAttribute("href")) ?? "");
    expect(url.origin + url.pathname).toBe("https://x.com/intent/post");
    expect(url.searchParams.get("text")).toBe(
      `2027-02-01 以降のわたしの居住地は${home ?? ""}！勤務地は${workplace ?? ""}になりました！がんばって通うぞ～✌😇✌ #どこに住みどこへ出勤するか決めてあげます`,
    );
    expect(url.searchParams.get("url")).toContain("#replay=20270201");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(page.getByRole("button", { name: "動画を保存" })).toBeHidden();
  });

  test("再生リンクをコピーできる", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await drawOnce(page);
    await page.getByRole("button", { name: "再生リンクをコピー" }).click();
    await expect(page.getByText("再生リンクをコピーしました")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await replayUrl(page));
  });

  test("リンクを開くと，本当の結果とは限らないと断ったうえで同じ日付と結果を何度でも再生する", async ({
    page,
  }) => {
    const [home = "", workplace = ""] = await drawOnce(page);
    // 回したあとで直した日付も，リンクへ入る．
    await page.getByLabel("いつから").fill("2028-04-01");
    await expect(page.locator("#results dd")).toHaveText([home, workplace]);
    await page.goto(await replayUrl(page));
    await expect(page.getByRole("heading", { name: "共有された回の再生" })).toBeVisible();
    await expect(page.getByText("実際の移住先と勤務地とは限りません")).toBeVisible();
    await expect(page.locator("#stage-heading")).toHaveText(
      "2028 年 4 月 1 日からの移住先と勤務地",
    );
    await expect(page.getByLabel("いつから")).toBeHidden();
    await expect(page.locator("#results dd")).toHaveText(["？", "？"]);
    for (const label of ["再生する", "もう一度再生する"]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await page.locator("#skip").click();
      await expect(page.getByRole("status")).toHaveText(
        `2028 年 4 月 1 日から，移住先は${home}，勤務地は${workplace}です．`,
      );
    }
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });

  test("再生をやめると，ふつうの抽選へ戻る", async ({ page }) => {
    await drawOnce(page);
    await page.goto(await replayUrl(page));
    await page.getByRole("button", { name: "再生をやめて自分で回す" }).click();
    await expect(page.getByRole("button", { name: "ルーレットを回す" })).toBeFocused();
    await expect(page.locator("#areas")).toBeVisible();
    await expect(page.locator("#replay-note")).toBeHidden();
    expect(new URL(page.url()).hash).toBe("");
  });

  test("切れたリンクでは，その旨を出してふつうに回せる", async ({ page }) => {
    await page.goto("./#replay=0Kz");
    await expect(page.getByText("共有リンクを読み取れませんでした")).toBeVisible();
    await drawOnce(page);
  });
});
