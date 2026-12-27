import { expect, test } from "@playwright/test";

const PUBLIC_URL = "https://tomio2480.github.io/tomio-relocation-roulette/";

test("SNS でリンクを貼ると，題名と 1200×630 の画像が出る", async ({ page, request }) => {
  await page.goto("./");
  const meta = (name: string) =>
    page.locator(`meta[property="${name}"], meta[name="${name}"]`).getAttribute("content");
  expect(await meta("og:title")).toBe(await page.title());
  expect(await meta("og:url")).toBe(PUBLIC_URL);
  expect(await meta("twitter:card")).toBe("summary_large_image");
  expect(await meta("og:image:alt")).not.toBe("");

  const image = (await meta("og:image")) ?? "";
  expect(image).toContain(PUBLIC_URL);
  const response = await request.get(new URL(page.url()).pathname + image.slice(PUBLIC_URL.length));
  expect(response.headers()["content-type"]).toBe("image/png");
  const png = await response.body();
  // PNG の幅と高さは，先頭から 16 バイト目と 20 バイト目にある．
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  expect([await meta("og:image:width"), await meta("og:image:height")]).toEqual(["1200", "630"]);
});
