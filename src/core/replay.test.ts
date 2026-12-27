import { describe, expect, it } from "vitest";
import { records } from "../data/records";
import { buildReel, cryptoRandom } from "./draw";
import { listMunicipalities } from "./municipality";
import { decodeReplay, encodeReplay, hasReplay } from "./replay";

const codes = listMunicipalities(records).map((item) => item.code);
const known = new Set(codes);
const replay = {
  home: buildReel(codes, [["01207"]], cryptoRandom),
  workplace: buildReel(codes, [["47382"]], cryptoRandom),
  startDate: "2027-04-01",
};

describe("再生リンク", () => {
  it("移住先，勤務地，日付が，取り違えられずに元へ戻る", () => {
    expect(decodeReplay(encodeReplay(replay), known)).toEqual(replay);
  });

  it("日付を決めていない回も元に戻る", () => {
    const undated = { ...replay, startDate: "" };
    expect(decodeReplay(encodeReplay(undated), known)).toEqual(undated);
  });

  it("全国のどの市区町村のコードも元に戻る", () => {
    for (const code of codes) {
      const only = { ...replay, workplace: buildReel([code], [], cryptoRandom) };
      expect(decodeReplay(encodeReplay(only), known)).toEqual(only);
    }
  });

  it("投稿先で切れないよう，英数字だけで書く", () => {
    expect(encodeReplay(replay)).toMatch(/^#replay=[0-9A-Za-z]+$/);
  });

  it("途中で切れたもの，記号の混ざったもの，一覧にない街，暦にない日付は受け付けない", () => {
    const hash = encodeReplay(replay);
    expect(decodeReplay(hash.slice(0, -1), known)).toBeNull();
    expect(decodeReplay(`${hash.slice(0, -1)}<`, known)).toBeNull();
    expect(decodeReplay(`${hash.slice(0, -3)}zzz`, known)).toBeNull();
    expect(decodeReplay(hash.replace("20270401", "20270230"), known)).toBeNull();
    expect(decodeReplay("#replay=", known)).toBeNull();
  });

  it("関係のないハッシュは，再生リンクとみなさない", () => {
    expect(hasReplay("#areas")).toBe(false);
    expect(hasReplay("")).toBe(false);
    expect(decodeReplay("#areas", known)).toBeNull();
  });
});
