import { describe, expect, it } from "vitest";
import { records } from "../data/records";
import { decodeAnnouncement, encodeAnnouncement, resolveAnnouncement } from "./announcement";
import { listMunicipalities } from "./municipality";

const municipalities = listMunicipalities(records);
const key = Uint8Array.from({ length: 10 }, (_, index) => index * 17 + 3);

describe("resolveAnnouncement", () => {
  it.each([
    [undefined, undefined],
    ["", ""],
    ["  ", "東京都千代田区"],
    ["北海道旭川市", ""],
  ])("どちらかが空なら発表しない（%s, %s）", (home, workplace) => {
    expect(resolveAnnouncement(home, workplace, municipalities)).toBeNull();
  });

  it("都道府県からの名前を市区町村コードへ直す", () => {
    expect(resolveAnnouncement("北海道旭川市", "東京都千代田区", municipalities)).toEqual({
      home: "01204",
      workplace: "13101",
    });
  });

  it("空白と，ケ・ヶの違いは無視する", () => {
    expect(resolveAnnouncement(" 北海道　旭川市\n", "神奈川県茅ケ崎市", municipalities)).toEqual({
      home: "01204",
      workplace: "14207",
    });
  });

  it("同じ名前が 2 つある泊村は，郡名まで書いたときだけ受け付ける", () => {
    expect(
      resolveAnnouncement("北海道泊村（古宇郡）", "北海道泊村(国後郡)", municipalities),
    ).toEqual({ home: "01403", workplace: "01696" });
    expect(() => resolveAnnouncement("北海道泊村", "東京都千代田区", municipalities)).toThrow(
      /NEXT_HOME/,
    );
  });

  it("一覧にない値は，値そのものを出さずに失敗させる", () => {
    const run = (): unknown => resolveAnnouncement("旭川市1条", "東京都千代田区", municipalities);
    expect(run).toThrow(/NEXT_HOME/);
    expect(run).not.toThrow(/1条/);
    expect(() => resolveAnnouncement("北海道旭川市", "本社", municipalities)).toThrow(
      /NEXT_WORKPLACE/,
    );
  });
});

describe("符号化", () => {
  const value = { home: "01204", workplace: "13101" };

  it("元へ戻せて，コードはそのままの形では残らない", () => {
    const encoded = encodeAnnouncement(value, key);
    expect(decodeAnnouncement(encoded)).toEqual(value);
    expect(encoded).not.toContain("01204");
    expect(atob(encoded)).not.toContain("01204");
    expect(atob(encoded)).not.toContain("13101");
  });

  it("発表しないときは空文字にする", () => {
    expect(encodeAnnouncement(null, key)).toBe("");
    expect(decodeAnnouncement("")).toBeNull();
  });
});
