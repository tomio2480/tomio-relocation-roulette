import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { areasOf } from "./areas";

type Position = "結果" | "1 つ前" | "2 つ前";

async function pick(
  page: Page,
  slot: "移住先" | "勤務地",
  position: Position,
  [prefecture, name]: readonly [string, string],
): Promise<void> {
  await page.getByLabel(`${slot}の${position}の都道府県`).selectOption(prefecture);
  await page.getByLabel(`${slot}の${position}の市区町村`).selectOption({ label: name });
}

async function spin(page: Page): Promise<void> {
  await page.locator("#spin").click();
  await page.getByRole("button", { name: "すぐに止める" }).click();
  await expect(page.locator("#share")).toBeVisible();
}

/** 結果と，その手前に流れた 2 つ．名前は上から下へ流れるため，手前のものほど下にある． */
async function shownEnding(page: Page, kind: "is-home" | "is-workplace"): Promise<string[]> {
  return page.locator(`.unit.${kind} .screen`).evaluate((screen) => {
    const rows = [...screen.querySelectorAll<HTMLElement>(".drum-row")]
      .filter((row) => row.checkVisibility())
      .map((row) => ({ row, top: row.getBoundingClientRect() }))
      .map(({ row, top }) => ({ row, center: top.y + top.height / 2 }))
      .sort((a, b) => a.center - b.center)
      .map(({ row }) => row);
    const winner = rows.findIndex((row) => row.classList.contains("is-winner"));
    return rows.slice(winner, winner + 3).map((row) => row.textContent);
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await page.getByRole("radio", { name: "結果を固定する" }).check();
});

test("結果，1 つ前，2 つ前に指定した街が，移住先と勤務地で取り違えなく出る", async ({ page }) => {
  await pick(page, "移住先", "結果", ["沖縄県", "与那国町"]);
  await pick(page, "移住先", "1 つ前", ["青森県", "大間町"]);
  await pick(page, "移住先", "2 つ前", ["長崎県", "対馬市"]);
  await pick(page, "勤務地", "結果", ["東京都", "小笠原村"]);
  await pick(page, "勤務地", "1 つ前", ["北海道", "泊村（国後郡）"]);
  await pick(page, "勤務地", "2 つ前", ["高知県", "馬路村"]);
  // 同じ結果を何度でも出せる．
  for (let i = 0; i < 2; i += 1) {
    await spin(page);
    await expect(page.getByRole("status")).toHaveText(
      "2027 年 2 月 1 日から，移住先は沖縄県与那国町，勤務地は東京都小笠原村です．",
    );
    await expect(page.locator("#results dd")).toHaveText(["沖縄県与那国町", "東京都小笠原村"]);
    expect(await shownEnding(page, "is-home")).toEqual([
      "沖縄県与那国町",
      "青森県大間町",
      "長崎県対馬市",
    ]);
    expect(await shownEnding(page, "is-workplace")).toEqual([
      "東京都小笠原村",
      "北海道泊村（国後郡）",
      "高知県馬路村",
    ]);
  }
});

test("指定した結果を，決まった文と再生リンクで投稿できる", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(globalThis, "VideoEncoder");
  });
  await page.reload();
  await page.getByRole("radio", { name: "結果を固定する" }).check();
  await pick(page, "移住先", "結果", ["沖縄県", "与那国町"]);
  await pick(page, "勤務地", "結果", ["東京都", "小笠原村"]);
  await spin(page);
  const post = new URL((await page.locator("#post-link").getAttribute("href")) ?? "").searchParams;
  expect(post.get("text")).toBe(
    "2027-02-01 以降のわたしの居住地は沖縄県与那国町！勤務地は東京都小笠原村になりました！がんばって通うぞ～✌😇✌ #どこに住みどこへ出勤するか決めてあげます",
  );
  await page.goto(post.get("url") ?? "");
  await expect(page.locator("#picks")).toBeHidden();
  await page.getByRole("button", { name: "再生する" }).click();
  await page.locator("#skip").click();
  await expect(page.locator("#results dd")).toHaveText(["沖縄県与那国町", "東京都小笠原村"]);
});

test("移住先で選んだ市区町村だけが移住先の候補に出て，勤務地の候補は変わらない", async ({
  page,
}) => {
  const home = areasOf(page, "移住先");
  await home.getByRole("button", { name: "すべて外す" }).click();
  await expect(page.locator("#spin")).toBeDisabled();
  await home.getByRole("button", { name: "北海道の内訳" }).click();
  await home.getByRole("checkbox", { name: "檜山振興局" }).check();
  await home.getByRole("button", { name: "四国の内訳" }).click();
  await home.getByRole("checkbox", { name: "香川県" }).check();
  await expect(page.getByLabel("勤務地の結果の都道府県").locator("option")).toHaveCount(48);
  const prefecture = page.getByLabel("移住先の結果の都道府県");
  await expect(prefecture.locator("option")).toHaveText(["ランダム", "北海道", "香川県"]);
  await prefecture.selectOption("北海道");
  await expect(page.getByLabel("移住先の結果の市区町村").locator("option")).toHaveText([
    "この中からランダム",
    "江差町",
    "上ノ国町",
    "厚沢部町",
    "乙部町",
    "奥尻町",
    "今金町",
    "せたな町",
  ]);
  await pick(page, "移住先", "結果", ["北海道", "奥尻町"]);
  await spin(page);
  await expect(page.locator("#results dd").first()).toHaveText("北海道奥尻町");
  for (const name of await shownEnding(page, "is-home")) expect(name).toMatch(/^(北海道|香川県)/);
});

test("選択から外した街の指定だけがランダムに戻り，残りの指定は変わらない", async ({ page }) => {
  await pick(page, "移住先", "結果", ["香川県", "直島町"]);
  await pick(page, "移住先", "1 つ前", ["高知県", "馬路村"]);
  await pick(page, "勤務地", "結果", ["香川県", "直島町"]);
  const home = areasOf(page, "移住先");
  await home.getByRole("button", { name: "四国の内訳" }).click();
  await home.getByRole("checkbox", { name: "香川県" }).uncheck();
  await expect(page.getByLabel("移住先の結果の都道府県")).toHaveValue("");
  await expect(page.getByLabel("移住先の結果の市区町村")).toHaveValue("");
  await expect(page.getByLabel("移住先の1 つ前の都道府県")).toHaveValue("高知県");
  await expect(page.getByLabel("勤務地の結果の都道府県")).toHaveValue("香川県");
  await spin(page);
  await expect(page.locator("#results dd").first()).not.toHaveText(/^香川県/);
  await expect(page.locator("#results dd").last()).toHaveText("香川県直島町");
  expect((await shownEnding(page, "is-home"))[1]).toBe("高知県馬路村");
});

test("日付を選べ，案内文と見出しと読み上げに入る", async ({ page }) => {
  await expect(page.getByLabel("いつから")).toHaveValue("2027-02-01");
  const lead = page.getByRole("banner").getByRole("paragraph");
  await expect(lead).toHaveText(
    "2027 年 2 月 1 日からの移住先と勤務地を，ルーレットで発表します．",
  );
  await page.getByLabel("いつから").fill("");
  await expect(lead).toHaveText("次の移住先と勤務地を，ルーレットで発表します．");
  await page.getByLabel("いつから").fill("2028-04-01");
  await expect(lead).toHaveText(
    "2028 年 4 月 1 日からの移住先と勤務地を，ルーレットで発表します．",
  );
  await expect(page.locator("#stage-heading")).toHaveText("2028 年 4 月 1 日からの移住先と勤務地");
  await spin(page);
  await expect(page.getByRole("status")).toHaveText(/^2028 年 4 月 1 日から，/);
});

test("何も指定しなくても，ランダムで回せる", async ({ page }) => {
  await spin(page);
  await expect(page.locator("#results").getByRole("link")).toHaveCount(2);
});

test("都道府県だけを指定すると，その中から出る", async ({ page }) => {
  await page.getByLabel("移住先の結果の都道府県").selectOption("香川県");
  await spin(page);
  await expect(page.locator("#results dd").first()).toHaveText(/^香川県.+[市町]$/);
  await page.getByText("結果を指定する").click();
  await page.getByLabel("移住先の結果の都道府県").selectOption("");
  await expect(page.getByLabel("移住先の結果の市区町村")).toBeDisabled();
});

test("回すと指定の欄が閉じ，結果が出るまで答えが画面に出ない", async ({ page }) => {
  await pick(page, "移住先", "結果", ["沖縄県", "与那国町"]);
  await expect(page.locator(".stage")).not.toContainText("与那国町");
  await page.locator("#spin").click();
  await expect(page.getByLabel("移住先の結果の都道府県")).toBeHidden();
  await page.getByRole("button", { name: "すぐに止める" }).click();
  await expect(page.locator("#results dd").first()).toHaveText("沖縄県与那国町");
  await expect(page.getByLabel("移住先の結果の都道府県")).toBeHidden();
});

test("結果の名前から，公式ページを新しいタブで開ける", async ({ page }) => {
  await pick(page, "移住先", "結果", ["沖縄県", "与那国町"]);
  await expect(page.locator("#results").getByRole("link")).toHaveCount(0);
  await expect(page.getByText("名前を押すと，公式ページを")).toBeHidden();
  await spin(page);
  const link = page.getByRole("link", { name: "沖縄県与那国町" });
  await expect(link).toHaveAttribute("href", "https://www.town.yonaguni.okinawa.jp/");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAccessibleDescription(/新しいタブで開きます/);
  await expect(page.getByText("名前を押すと，公式ページを")).toBeVisible();
});

test("ランダムへ切り替えると，結果と指定の欄が消える", async ({ page }) => {
  await spin(page);
  await page.getByRole("radio", { name: "ランダム" }).check();
  await expect(page.locator("#results dd")).toHaveText(["？", "？"]);
  await expect(page.locator("#picks")).toBeHidden();
  await expect(page.locator("#areas")).toBeVisible();
});

test("指定の欄に axe-core の指摘がなく，プルダウンの高さが 44px 以上ある", async ({ page }) => {
  await pick(page, "勤務地", "2 つ前", ["東京都", "小笠原村"]);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  for (const target of await page.locator("#picks select, #picks summary").all()) {
    expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
});
