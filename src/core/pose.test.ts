import { describe, expect, it } from "vitest";
import { ROW_COUNT, loserBrightness, rowPose, visibleIndexes, winnerScale } from "./pose";

describe("rowPose", () => {
  it("中央の行は，縮まず透けずに画面の真ん中へ来る", () => {
    expect(rowPose(0)).toEqual({ topPercent: 50, scaleX: 1, scaleY: 1, opacity: 1 });
  });

  it("中央から離れるほど，つぶれて薄くなる", () => {
    const [near, far] = [rowPose(1), rowPose(2)];
    expect(near.topPercent).toBeLessThan(50);
    expect(far.topPercent).toBeLessThan(near.topPercent);
    expect(far.scaleY).toBeLessThan(near.scaleY);
    expect(far.opacity).toBeLessThan(near.opacity);
  });
});

describe("visibleIndexes", () => {
  it("いちばん近い行を中心に，続いた番号を返す", () => {
    expect(visibleIndexes(10.4)).toEqual([7, 8, 9, 10, 11, 12, 13]);
    expect(visibleIndexes(10.4)).toHaveLength(ROW_COUNT);
  });
});

describe("拡大と減光", () => {
  it("短い名前は 1.9 倍，長い名前は画面幅の 94% までになる", () => {
    expect(winnerScale(1, 100, 1000)).toBeCloseTo(1.9);
    expect(winnerScale(1, 800, 1000) * 800).toBeCloseTo(940);
  });

  it("止まるまでは，大きさも明るさも変えない", () => {
    expect(winnerScale(0, 100, 1000)).toBe(1);
    expect(loserBrightness(0)).toBe(1);
    expect(loserBrightness(1)).toBeCloseTo(0.55);
  });
});
