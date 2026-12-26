import { describe, expect, it } from "vitest";
import { records } from "../data/records";
import { buildReel, cryptoRandom } from "./draw";
import { listMunicipalities } from "./municipality";
import { decodeReplay, encodeReplay, hasReplay } from "./replay";

const codes = listMunicipalities(records).map((item) => item.code);
const known = new Set(codes);
const reel = buildReel(codes, "01207", cryptoRandom);

describe("再生リンク", () => {
  it("流れる名前の並びと結果が，そのまま元に戻る", () => {
    expect(decodeReplay(encodeReplay(reel), known)).toEqual(reel);
  });

  it("全国のどの市区町村のコードも元に戻る", () => {
    for (const code of codes) {
      const only = buildReel([code], code, cryptoRandom);
      expect(decodeReplay(encodeReplay(only), known)).toEqual(only);
    }
  });

  it("投稿先で切れないよう，英数字だけで書く", () => {
    expect(encodeReplay(reel)).toMatch(/^#replay=[0-9A-Za-z]+$/);
  });

  it("途中で切れたもの，記号の混ざったもの，一覧にない街は受け付けない", () => {
    const hash = encodeReplay(reel);
    expect(decodeReplay(hash.slice(0, -1), known)).toBeNull();
    expect(decodeReplay(`${hash.slice(0, -1)}<`, known)).toBeNull();
    expect(decodeReplay(`${hash.slice(0, -3)}zzz`, known)).toBeNull();
    expect(decodeReplay("#replay=", known)).toBeNull();
  });

  it("関係のないハッシュは，再生リンクとみなさない", () => {
    expect(hasReplay("#areas")).toBe(false);
    expect(hasReplay("")).toBe(false);
    expect(decodeReplay("#areas", known)).toBeNull();
  });
});
