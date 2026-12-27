import { describe, expect, it } from "vitest";
import { buildReel, randomInt } from "./draw";

/** 再現できる擬似乱数（mulberry32）． */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}
const pool = Array.from({ length: 100 }, (_, index) => `c${index}`);

describe("randomInt", () => {
  it("乱数の範囲の端でも，特定の値へ偏らない", () => {
    // 2^32 % 3 = 1 のため，最大値 1 つだけが余りになる．
    const values = [0xffffffff, 4];
    expect(randomInt(3, () => values.shift() ?? 0)).toBe(1);
    expect(values).toHaveLength(0);
  });

  it("どの候補もほぼ同じ回数だけ出る", () => {
    const random = seeded(1);
    const counts = new Array<number>(7).fill(0);
    for (let i = 0; i < 70_000; i += 1) {
      const value = randomInt(7, random);
      counts[value] = (counts[value] ?? 0) + 1;
    }
    for (const count of counts) expect(Math.abs(count - 10_000)).toBeLessThan(500);
  });

  it("候補がないときは失敗させる", () => {
    expect(() => randomInt(0, seeded(1))).toThrow(RangeError);
  });
});

describe("buildReel", () => {
  it("止まる位置に当選者を置き，その先にも続きを並べる", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const reel = buildReel(pool, [["c42"]], seeded(seed));
      expect(reel.codes[reel.stopIndex]).toBe("c42");
      expect(reel.stopIndex).toBeGreaterThanOrEqual(40);
      expect(reel.codes.length).toBeGreaterThanOrEqual(reel.stopIndex + 4);
      expect(reel.codes.every((code) => pool.includes(code))).toBe(true);
    }
  });

  it.each([2, 3, 100])("候補が %i 件なら，同じ名前を続けて流さない", (size) => {
    for (let seed = 0; seed < 50; seed += 1) {
      const { codes } = buildReel(pool.slice(0, size), [["c1"]], seeded(seed));
      codes.forEach((code, index) => {
        expect(code).not.toBe(codes[index + 1]);
      });
    }
  });

  it("候補が 1 件でも回せる", () => {
    const reel = buildReel(["c0"], [], seeded(1));
    expect(new Set(reel.codes)).toEqual(new Set(["c0"]));
  });

  it("結果，1 つ前，2 つ前を指定でき，指定した街の隣に同じ名前を流さない", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const small = pool.slice(0, 4);
      const { codes, stopIndex } = buildReel(small, [["c1"], undefined, ["c2"]], seeded(seed));
      expect(codes[stopIndex]).toBe("c1");
      expect(codes[stopIndex - 2]).toBe("c2");
      codes.forEach((code, index) => {
        expect(code).not.toBe(codes[index + 1]);
      });
    }
  });

  it("結果だけを空にすると，1 つ前と違う街が偏らずに出る", () => {
    const random = seeded(1);
    const winners = Array.from({ length: 200 }, () => {
      const { codes, stopIndex } = buildReel(pool.slice(0, 3), [undefined, ["c0"]], random);
      expect(codes[stopIndex - 1]).toBe("c0");
      return codes[stopIndex];
    });
    expect(new Set(winners)).toEqual(new Set(["c1", "c2"]));
  });

  it("候補を複数渡した位置は，その中から選ぶ", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const { codes, stopIndex } = buildReel(pool, [["c7", "c8"]], seeded(seed));
      expect(["c7", "c8"]).toContain(codes[stopIndex]);
    }
  });

  it("同じ街を続けて指定したら，そのとおりに流す", () => {
    const { codes, stopIndex } = buildReel(pool, [["c5"], ["c5"], ["c5"]], seeded(1));
    expect(codes.slice(stopIndex - 2, stopIndex + 1)).toEqual(["c5", "c5", "c5"]);
  });

  it("候補がないときは失敗させる", () => {
    expect(() => buildReel([], [], seeded(1))).toThrow(RangeError);
  });
});
