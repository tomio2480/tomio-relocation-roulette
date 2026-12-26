import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("移住先，勤務地の順に Secret の値が出る", async ({ page }) => {
  await expect(page.getByRole("radio", { name: "実際のとみお" })).toBeChecked();
  await expect(page.locator("#areas")).toBeHidden();
  await page.getByRole("button", { name: "移住先のルーレットを回す" }).click();
  await page.getByRole("button", { name: "すぐに止める" }).click();
  await expect(page.getByRole("status")).toHaveText("移住先は，沖縄県与那国町です．");
  await expect(page.locator("#results dd")).toHaveText(["沖縄県与那国町", "？"]);
  await page.getByRole("button", { name: "勤務地のルーレットを回す" }).click();
  await page.getByRole("button", { name: "すぐに止める" }).click();
  await expect(page.getByRole("status")).toHaveText("勤務地は，東京都小笠原村です．");
  await expect(page.locator("#results dd")).toHaveText(["沖縄県与那国町", "東京都小笠原村"]);
  // 書き換えたリンクが，実際の発表と取り違えられないようにする．
  await expect(page.locator("#post-link")).toBeHidden();
  await expect(page.locator("#copy-link")).toBeHidden();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("結果の名前から，公式ページを新しいタブで開ける", async ({ page }) => {
  await expect(page.locator("#results").getByRole("link")).toHaveCount(0);
  await expect(page.getByText("名前を押すと，公式ページを")).toBeHidden();
  await page.getByRole("button", { name: "移住先のルーレットを回す" }).click();
  await page.getByRole("button", { name: "すぐに止める" }).click();
  const link = page.getByRole("link", { name: "沖縄県与那国町" });
  await expect(link).toHaveAttribute("href", "https://www.town.yonaguni.okinawa.jp/");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAccessibleDescription(/新しいタブで開きます/);
  await expect(page.getByText("名前を押すと，公式ページを")).toBeVisible();
});

test("回す前の画面には答えが出ていない", async ({ page }) => {
  await expect(page.locator("main")).not.toContainText("与那国町");
  await expect(page.locator("main")).not.toContainText("小笠原村");
});

test("ランダムへ切り替えると，結果が消えて選択パネルが出る", async ({ page }) => {
  await page.getByRole("button", { name: "移住先のルーレットを回す" }).click();
  await page.getByRole("button", { name: "すぐに止める" }).click();
  await page.getByRole("radio", { name: "ランダム" }).check();
  await expect(page.locator("#results dd")).toHaveText(["？"]);
  await expect(page.locator("#areas")).toBeVisible();
});
