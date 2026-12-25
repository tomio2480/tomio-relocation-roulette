import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { KEY_LENGTH, encodeAnnouncement, resolveAnnouncement } from "./src/core/announcement";
import { listMunicipalities } from "./src/core/municipality";
import { records } from "./src/data/records";

// GitHub Pages のプロジェクトサイトはリポジトリ名のパスで配信される．
const PAGES_BASE = "/tomio-relocation-roulette/";

/**
 * 公開版の Content Security Policy．外部との通信はしない．
 * 開発サーバーは HMR のためにインラインのスタイルと WebSocket を使うため，ビルド時だけ付ける．
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  // 文字列から HTML を作る操作を拒む．DOM へは textContent でしか書かない．
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join("; ");

/** 文字コードの宣言は先頭 1024 バイトに置く必要があるため，CSP はその直後に差し込む． */
const CHARSET_META = '<meta charset="utf-8" />';

function contentSecurityPolicy(): Plugin {
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml(html) {
      if (!html.includes(CHARSET_META)) {
        throw new Error(`index.html に ${CHARSET_META} がないため，CSP を差し込めません`);
      }
      const csp = `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`;
      return html.replace(CHARSET_META, () => `${CHARSET_META}\n    ${csp}`);
    },
  };
}

function embeddedAnnouncement(): string {
  const home = process.env["NEXT_HOME"];
  const workplace = process.env["NEXT_WORKPLACE"];
  const value = resolveAnnouncement(home, workplace, listMunicipalities(records));
  if (value === null && (home?.trim() || workplace?.trim())) {
    console.warn("NEXT_HOME と NEXT_WORKPLACE の片方が空のため，発表モードは選択不可になります");
  }
  return encodeAnnouncement(value, crypto.getRandomValues(new Uint8Array(KEY_LENGTH)));
}

export default defineConfig({
  base: PAGES_BASE,
  plugins: [contentSecurityPolicy()],
  define: {
    __ANNOUNCEMENT__: JSON.stringify(embeddedAnnouncement()),
  },
  build: {
    target: "es2022",
    // 先読みするチャンクがない．ポリフィルは connect-src 'none' とも食い違う．
    modulePreload: { polyfill: false },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
