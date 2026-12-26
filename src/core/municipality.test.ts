import { describe, expect, it } from "vitest";
import { records } from "../data/records";
import { buildAreaTree, listMunicipalities } from "./municipality";

describe("市区町村データ", () => {
  const municipalities = listMunicipalities(records);

  it("北方四島の 6 村を除く全国 1,741 市区町村を持つ", () => {
    expect(municipalities).toHaveLength(1741);
    expect(new Set(municipalities.map((item) => item.prefecture)).size).toBe(47);
    expect(municipalities.filter((item) => item.name.endsWith("市"))).toHaveLength(792);
    expect(municipalities.filter((item) => item.name.endsWith("区"))).toHaveLength(23);
  });

  it("コードと，都道府県名を付けた名前が重ならない", () => {
    expect(new Set(municipalities.map((item) => item.code)).size).toBe(1741);
    expect(new Set(municipalities.map((item) => item.prefecture + item.name)).size).toBe(1741);
  });
});

describe("buildAreaTree", () => {
  const tree = buildAreaTree(records);
  const find = (nodes: readonly AreaNodeLike[], label: string): AreaNodeLike => {
    const found = nodes.find((node) => node.label === label);
    if (found === undefined) throw new Error(`${label} がない`);
    return found;
  };
  type AreaNodeLike = (typeof tree)[number];

  it("最上位は北海道と 7 つの地方で，全市区町村を 1 回ずつ含む", () => {
    expect(tree.map((node) => node.label)).toEqual([
      "北海道",
      "東北",
      "関東",
      "中部",
      "近畿",
      "中国",
      "四国",
      "九州・沖縄",
    ]);
    const codes = tree.flatMap((node) => node.codes);
    expect(codes).toHaveLength(1741);
    expect(new Set(codes).size).toBe(1741);
  });

  it("北海道は 14 の振興局に分かれ，その下に市町村が並ぶ", () => {
    const hokkaido = find(tree, "北海道");
    expect(hokkaido.children).toHaveLength(14);
    const kamikawa = find(hokkaido.children, "上川総合振興局");
    expect(find(kamikawa.children, "旭川市").codes).toEqual(["01204"]);
  });

  it("北海道以外は地方・都道府県・郡などの順に分かれる", () => {
    const tokyo = find(find(tree, "関東").children, "東京都");
    expect(tokyo.children.map((node) => node.label)).toEqual([
      "特別区",
      "市部",
      "西多摩郡",
      "島しょ部",
    ]);
    expect(find(tokyo.children, "特別区").codes).toHaveLength(23);
  });

  it("括りの ID が重ならない", () => {
    const ids: string[] = [];
    const visit = (node: AreaNodeLike): void => {
      ids.push(node.id);
      node.children.forEach(visit);
    };
    tree.forEach(visit);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
