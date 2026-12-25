import { describe, expect, it } from "vitest";
import { checkState, countSelected, setNode } from "./selection";

const node = { id: "x", label: "空知", children: [], codes: ["1", "2", "3"] };

describe("括り単位の選択", () => {
  it("中の市区町村の選択数から ON・一部・OFF を決める", () => {
    expect(checkState(node, new Set(["1", "2", "3", "9"]))).toBe("all");
    expect(checkState(node, new Set(["2", "9"]))).toBe("some");
    expect(checkState(node, new Set(["9"]))).toBe("none");
    expect(countSelected(node, new Set(["1", "3", "9"]))).toBe(2);
  });

  it("括りを ON/OFF しても，外側の選択と元の Set は変えない", () => {
    const before = new Set(["1", "9"]);
    expect([...setNode(node, before, true)].sort()).toEqual(["1", "2", "3", "9"]);
    expect([...setNode(node, before, false)]).toEqual(["9"]);
    expect([...before]).toEqual(["1", "9"]);
  });
});
