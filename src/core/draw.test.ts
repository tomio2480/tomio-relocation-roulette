import { describe, expect, it } from "vitest";
import { buildReel, randomInt, reelPosition } from "./draw";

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
  it("割り切れない端の値を引き直し，偏りを作らない", () => {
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
      const reel = buildReel(pool, "c42", seeded(seed));
      expect(reel.codes[reel.stopIndex]).toBe("c42");
      expect(reel.stopIndex).toBeGreaterThanOrEqual(40);
      expect(reel.codes.length).toBeGreaterThanOrEqual(reel.stopIndex + 4);
      expect(reel.codes.every((code) => pool.includes(code))).toBe(true);
    }
  });

  it.each([2, 3, 100])("候補が %i 件なら，同じ名前を続けて流さない", (size) => {
    for (let seed = 0; seed < 50; seed += 1) {
      const { codes } = buildReel(pool.slice(0, size), "c1", seeded(seed));
      codes.forEach((code, index) => {
        expect(code).not.toBe(codes[index + 1]);
      });
    }
  });

  it("候補が 1 件でも回せる", () => {
    const reel = buildReel(["c0"], "c0", seeded(1));
    expect(new Set(reel.codes)).toEqual(new Set(["c0"]));
  });

  it("候補にない当選者は受け付けない", () => {
    expect(() => buildReel(pool, "zz", seeded(1))).toThrow(RangeError);
  });
});

describe("reelPosition", () => {
  it("0 から止まる位置まで戻らずに進み，次第に遅くなる", () => {
    const positions = Array.from({ length: 11 }, (_, i) => reelPosition(i * 1000, 10_000, 60));
    const steps = positions.slice(1).map((value, i) => value - (positions[i] ?? 0));
    expect(positions[0]).toBe(0);
    expect(positions[10]).toBe(60);
    steps.forEach((step, i) => {
      expect(step).toBeGreaterThan(0);
      if (i > 0) expect(step).toBeLessThan(steps[i - 1] ?? 0);
    });
  });

  it("時間を過ぎても止まる位置を越えない", () => {
    expect(reelPosition(99_999, 10_000, 60)).toBe(60);
  });
});
