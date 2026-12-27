/**
 * SNS でリンクを貼ったときに出る画像（public/ogp.png）を作る．
 * 使い方: node scripts/generate-ogp-image.mjs
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = new URL("../", import.meta.url);
const output = fileURLToPath(new URL("public/ogp.png", root));
const heading = /<h1>(.+)<\/h1>/.exec(readFileSync(new URL("index.html", root), "utf8"))?.[1];
if (heading === undefined) throw new Error("index.html に見出しがありません");

// 市区町村の名前は入れない．決まった移住先や勤務地だと受け取られるためである．
const drum = (label, color, icon) => `
  <div class="unit" style="--color: ${color}">
    <p class="label"><svg viewBox="0 0 24 24"><path d="${icon}" fill="currentColor" fill-rule="evenodd" /></svg>${label}</p>
    <div class="drum"><p class="near">？？？</p><p class="center">？？？</p><p class="near">？？？</p></div>
  </div>`;

const html = `<!doctype html>
<html lang="ja">
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; margin: 0; }
    body {
      display: flex; flex-direction: column; justify-content: space-between;
      width: 1200px; height: 630px; padding: 52px 56px 56px;
      background: #07142b; color: #f2f6ff;
      font-family: "Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", Meiryo, sans-serif;
      font-weight: 700; text-align: center;
    }
    h1 { font-size: 78px; line-height: 1.25; word-break: keep-all; text-wrap: balance; }
    .drums { display: flex; gap: 24px; }
    .unit { flex: 1; overflow: hidden; border: 6px solid var(--color); border-radius: 16px; }
    .label {
      display: flex; align-items: center; justify-content: center; gap: 14px;
      height: 76px; background: #0e2145; color: var(--color); font-size: 42px;
    }
    svg { width: 44px; height: 44px; }
    .drum {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      height: 212px; background: linear-gradient(#071a3d, #14549a, #071a3d);
      line-height: 1.1; white-space: nowrap;
    }
    .center { color: #4fc3f7; font-size: 96px; }
    .near { color: #f2b8e6; font-size: 60px; opacity: 0.45; transform: scaleY(0.8); }
  </style>
  <h1>${heading}</h1>
  <div class="drums">
    ${drum("移住先", "#ffb74d", "M12 2.5 1.5 12H4.5V21.5H10V15H14V21.5H19.5V12H22.5Z")}
    ${drum("勤務地", "#81e0a0", "M4 2.5H20V21.5H14V17H10V21.5H4ZM7 5.5V8H10V5.5ZM14 5.5V8H17V5.5ZM7 11V13.5H10V11ZM14 11V13.5H17V11Z")}
  </div>
</html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html);
  await page.screenshot({ path: output });
} finally {
  await browser.close();
}
console.log(output);
