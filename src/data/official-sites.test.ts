import { describe, expect, it } from "vitest";
import { listMunicipalities } from "../core/municipality";
import { officialSites, records } from "./records";

const HOKKAIDO_PAGE = "https://www.pref.hokkaido.lg.jp/sm/hrt/";

describe("公式ページ", () => {
  const municipalities = listMunicipalities(records);

  it("すべての市区町村にあり，余りがない", () => {
    expect([...officialSites.keys()].sort()).toEqual(
      municipalities.map((item) => item.code).sort(),
    );
    for (const url of officialSites.values()) expect(url).toMatch(/^https?:\/\//);
  });

  it("北方四島の 6 村は，北海道庁の島ごとのページへつなぐ", () => {
    const pages = ["01695", "01696", "01697", "01698", "01699", "01700"].map((code) =>
      officialSites.get(code),
    );
    expect(pages).toEqual(
      ["sikotanntou", "kunasiritou", "kunasiritou", "etorofu", "etorofu", "etorofu"].map(
        (island) => `${HOKKAIDO_PAGE}${island}.html`,
      ),
    );
  });

  it("北方四島のほかは，別の市区町村と同じページにならない", () => {
    const urls = [...officialSites.values()].filter((url) => !url.startsWith(HOKKAIDO_PAGE));
    expect(new Set(urls).size).toBe(1741);
  });
});
