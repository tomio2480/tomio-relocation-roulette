import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { areasOf } from "./areas";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("開いた直後はランダムモードで，全国が選択中になっている", async ({ page }) => {
  await expect(page.locator("#picks")).toBeHidden();
  await expect(page.getByRole("radio", { name: "ランダム" })).toBeChecked();
  await expect(page.getByText("1,747 件を選択中")).toHaveCount(2);
});

test("振興局だけに絞ると，その中の市町村が出る", async ({ page }) => {
  const home = areasOf(page, "移住先");
  await home.getByRole("button", { name: "すべて外す" }).click();
  await expect(page.getByRole("button", { name: "ルーレットを回す" })).toBeDisabled();
  await home.getByRole("button", { name: "北海道の内訳" }).click();
  await home.getByRole("checkbox", { name: "檜山振興局" }).check();
  await areasOf(page, "勤務地").getByRole("button", { name: "移住先と同じにする" }).click();
  await expect(page.getByText("7 件を選択中")).toHaveCount(2);
  await expect(home.getByRole("checkbox", { name: "北海道" })).toHaveJSProperty(
    "indeterminate",
    true,
  );
  for (let i = 0; i < 5; i += 1) {
    await page.locator("#spin").click();
    await page.getByRole("button", { name: "すぐに止める" }).click();
    await expect(page.getByRole("status")).toHaveText(
      /^2027 年 2 月 1 日から，移住先は北海道(江差町|上ノ国町|厚沢部町|乙部町|奥尻町|今金町|せたな町)，勤務地は北海道(江差町|上ノ国町|厚沢部町|乙部町|奥尻町|今金町|せたな町)です．$/,
    );
  }
});

test("北方四島だけに絞ると，6 村のどれかが出る", async ({ page }) => {
  const workplace = areasOf(page, "勤務地");
  await workplace.getByRole("button", { name: "すべて外す" }).click();
  await workplace.getByRole("button", { name: "北海道の内訳" }).click();
  await workplace.getByRole("checkbox", { name: "北方四島" }).check();
  await areasOf(page, "移住先").getByRole("button", { name: "勤務地と同じにする" }).click();
  await expect(page.getByText("6 件を選択中")).toHaveCount(2);
  await page.locator("#spin").click();
  await page.getByRole("button", { name: "すぐに止める" }).click();
  await expect(page.getByRole("status")).toHaveText(
    /^2027 年 2 月 1 日から，移住先は北海道(色丹村|泊村（国後郡）|留夜別村|留別村|紗那村|蘂取村)，勤務地は北海道(色丹村|泊村（国後郡）|留夜別村|留別村|紗那村|蘂取村)です．$/,
  );
  const links = page.locator("#results").getByRole("link");
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute(
      "href",
      /^https:\/\/www\.pref\.hokkaido\.lg\.jp\/sm\/hrt\/(sikotanntou|kunasiritou|etorofu)\.html$/,
    );
  }
});

test("都道府県を丸ごと外し，市区町村 1 件だけを戻せる", async ({ page }) => {
  const home = areasOf(page, "移住先");
  await home.getByRole("button", { name: "関東の内訳" }).click();
  await home.getByRole("checkbox", { name: "東京都" }).uncheck();
  await expect(home.getByText("1,685 件を選択中")).toBeVisible();
  await home.getByRole("button", { name: "東京都の内訳" }).click();
  await home.getByRole("button", { name: "特別区の内訳" }).click();
  await home.getByRole("checkbox", { name: "千代田区" }).check();
  await expect(home.getByText("1,686 件を選択中")).toBeVisible();
});

test("移住先と勤務地で別々に選ぶと，それぞれの中から流れて出る", async ({ page }) => {
  const slots = [
    { areas: areasOf(page, "移住先"), kind: "is-home", prefecture: "香川県" },
    { areas: areasOf(page, "勤務地"), kind: "is-workplace", prefecture: "高知県" },
  ];
  for (const { areas, prefecture } of slots) {
    await areas.getByRole("button", { name: "すべて外す" }).click();
    // 片方だけ選んだ状態でも回せない．
    await expect(page.locator("#spin")).toBeDisabled();
    await areas.getByRole("button", { name: "四国の内訳" }).click();
    await areas.getByRole("checkbox", { name: prefecture }).check();
  }
  for (let i = 0; i < 3; i += 1) {
    await page.locator("#spin").click();
    await page.getByRole("button", { name: "すぐに止める" }).click();
    for (const { kind, prefecture } of slots) {
      await expect(page.locator(`.result.${kind} dd`)).toHaveText(new RegExp(`^${prefecture}`));
      const shown = await page.locator(`.unit.${kind} .drum-prefecture`).allTextContents();
      expect(new Set(shown)).toEqual(new Set([prefecture]));
    }
  }
});

test("止まった行が画面の中央に来て，結果と一致する", async ({ page }) => {
  await page.locator("#spin").click();
  await expect(areasOf(page, "移住先").getByRole("checkbox", { name: "北海道" })).toBeDisabled();
  await expect(areasOf(page, "勤務地").getByRole("checkbox", { name: "北海道" })).toBeDisabled();
  await page.getByRole("button", { name: "すぐに止める" }).click();
  for (const kind of ["is-home", "is-workplace"]) {
    const winner = page.locator(`.unit.${kind} .drum-row.is-winner`);
    const name = await winner.textContent();
    await expect(page.locator(`.result.${kind} dd`)).toHaveText(name ?? "");
    const [row, screen] = await Promise.all([
      winner.boundingBox(),
      page.locator(`.unit.${kind} .screen`).boundingBox(),
    ]);
    if (row === null || screen === null) throw new Error("画面が見えていない");
    expect(Math.abs(row.y + row.height / 2 - (screen.y + screen.height / 2))).toBeLessThan(2);
  }
});

test("回すボタンを二度押ししても，そのまま約 16 秒流れて止まる", async ({ page }) => {
  await page.locator("#spin").dblclick();
  await expect(page.getByRole("button", { name: "回転中" })).toBeDisabled();
  await page.waitForTimeout(14_000);
  await expect(page.getByRole("status")).toBeEmpty();
  await expect(page.getByRole("status")).toHaveText(/です．$/, { timeout: 5000 });
  await expect(page.getByRole("button", { name: "すぐに止める" })).toBeHidden();
});

test("止めるボタンは回すボタンより小さく，結果の欄を挟んで離れている", async ({ page }) => {
  await page.locator("#spin").click();
  const [spin, results, skip] = await Promise.all(
    ["#spin", "#results", "#skip"].map((selector) => page.locator(selector).boundingBox()),
  );
  if (!spin || !results || !skip) throw new Error("ボタンが見えていない");
  expect(skip.width).toBeLessThan(spin.width / 2);
  expect(skip.height).toBeGreaterThanOrEqual(44);
  expect(skip.y).toBeGreaterThanOrEqual(results.y + results.height);
});

test("キーボードで止めると，フォーカスが回すボタンへ戻る", async ({ page }) => {
  await page.locator("#spin").press("Enter");
  await expect(page.locator("#spin")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#skip")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#spin")).toBeFocused();
});

test("動きを減らす設定では，回さずに結果を出す", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#spin").click();
  await expect(page.getByRole("status")).toHaveText(/です．$/, { timeout: 1000 });
});

test("最も長い名前が大きくなっても，画面からはみ出さない", async ({ page }) => {
  const home = areasOf(page, "移住先");
  await home.getByRole("button", { name: "すべて外す" }).click();
  await home.getByRole("button", { name: "九州・沖縄の内訳" }).click();
  await home.getByRole("button", { name: "鹿児島県の内訳" }).click();
  await home.getByRole("button", { name: "市部の内訳" }).click();
  await home.getByRole("checkbox", { name: "いちき串木野市" }).check();
  await page.locator("#spin").click();
  await page.getByRole("button", { name: "すぐに止める" }).click();
  const unit = page.locator(".unit.is-home");
  const winner = unit.locator(".drum-row.is-winner");
  const [prefecture, name, screen] = await Promise.all([
    winner.locator(".drum-prefecture").boundingBox(),
    winner.locator(".drum-name").boundingBox(),
    unit.locator(".screen").boundingBox(),
  ]);
  if (!prefecture || !name || !screen) throw new Error("画面が見えていない");
  expect(prefecture.x).toBeGreaterThanOrEqual(screen.x);
  expect(name.x + name.width).toBeLessThanOrEqual(screen.x + screen.width);
});

test("止まった名前は，まわりの名前より大きくなる", async ({ page }) => {
  const workplace = areasOf(page, "勤務地");
  await workplace.getByRole("button", { name: "すべて外す" }).click();
  await workplace.getByRole("button", { name: "北海道の内訳" }).click();
  await workplace.getByRole("checkbox", { name: "檜山振興局" }).check();
  await page.locator("#spin").click();
  const winner = page.locator(".unit.is-workplace .drum-row.is-winner");
  await page.getByRole("button", { name: "すぐに止める" }).click();
  await expect(page.getByRole("status")).toHaveText(/です．$/);
  const scale = await winner.evaluate((row) => new DOMMatrix(getComputedStyle(row).transform).a);
  expect(scale).toBeGreaterThan(1.3);
});

test("移住先と勤務地が，名前と絵の付いた 2 台として並び，1 つのボタンで回る", async ({
  page,
  isMobile,
}) => {
  const units = page.locator(".unit");
  await expect(units.locator(".unit-label")).toHaveText(["移住先", "勤務地"]);
  await expect(units.locator(".unit-label svg")).toHaveCount(2);
  const [home, workplace] = await Promise.all([
    units.nth(0).boundingBox(),
    units.nth(1).boundingBox(),
  ]);
  if (!home || !workplace) throw new Error("画面が見えていない");
  if (isMobile) expect(workplace.y).toBeGreaterThanOrEqual(home.y + home.height);
  else expect(workplace.x).toBeGreaterThanOrEqual(home.x + home.width);
  await page.locator("#spin").click();
  await expect(page.locator(".screen.is-running")).toHaveCount(2);
  await page.locator("#skip").click();
  await expect(page.locator("#results dt")).toHaveText(["移住先", "勤務地"]);
  await expect(page.locator("#results").getByRole("link")).toHaveCount(2);
});

test("開始日を入れると見出しに出て，空にすると日付なしになる", async ({ page }) => {
  const heading = page.locator("#stage-heading");
  await expect(heading).toHaveText("2027 年 2 月 1 日からの移住先と勤務地");
  await page.getByLabel("いつから").fill("2028-04-01");
  await expect(heading).toHaveText("2028 年 4 月 1 日からの移住先と勤務地");
  await page.getByLabel("いつから").fill("");
  await expect(heading).toHaveText("次の移住先と勤務地");
  await page.locator("#spin").click();
  await expect(page.getByLabel("いつから")).toBeDisabled();
  await page.locator("#skip").click();
  await expect(page.getByRole("status")).toHaveText(/^移住先は.+，勤務地は.+です．$/);
});

test("axe-core の指摘がなく，横スクロールも出ない", async ({ page }) => {
  for (const slot of ["移住先", "勤務地"] as const) {
    await areasOf(page, slot).getByRole("button", { name: "関東の内訳" }).click();
    await areasOf(page, slot).getByRole("button", { name: "東京都の内訳" }).click();
  }
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflows).toBe(false);
});
