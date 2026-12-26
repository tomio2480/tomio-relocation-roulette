import { describe, expect, it } from "vitest";
import { START_INDEX, STOP_INDEX, TOTAL_MS, reelPosition, winnerGrowth } from "./motion";

const STEP_MS = 10;
const positions = Array.from({ length: TOTAL_MS / STEP_MS + 1 }, (_, i) =>
  reelPosition(i * STEP_MS),
);
const speeds = positions
  .slice(1)
  .map((value, i) => ((value - (positions[i] ?? 0)) * 1000) / STEP_MS);
const lowest = Math.min(...positions);
const lowestAt = positions.lastIndexOf(lowest);
const stoppedAt = positions.findIndex((value) => value === STOP_INDEX);
const speedBeforeStop = (seconds: number): number =>
  speeds[stoppedAt - (seconds * 1000) / STEP_MS] ?? 0;

describe("reelPosition", () => {
  it("止まった状態から始まり，逆向きに 2 行引いてから流れる", () => {
    expect(positions.slice(0, 100).every((value) => value === START_INDEX)).toBe(true);
    expect(lowest).toBeCloseTo(START_INDEX - 2);
    const forward = speeds.slice(lowestAt);
    expect(forward.every((speed) => speed >= 0)).toBe(true);
  });

  it("位置が飛ばない", () => {
    expect(Math.max(...speeds.map(Math.abs))).toBeLessThan(13);
  });

  it("最も速いときは，毎秒およそ 12 行で流れる", () => {
    expect(Math.max(...speeds)).toBeGreaterThan(11.5);
    expect(Math.max(...speeds)).toBeLessThan(12.5);
  });

  it.each([
    [7, 4.3],
    [5.6, 2.8],
    [4.6, 2],
    [2.6, 1],
    [1.6, 0.6],
  ])("止まる %f 秒前の速さが，映像の毎秒 %f 行に近い", (seconds, measured) => {
    expect(Math.abs(speedBeforeStop(seconds) - measured)).toBeLessThan(0.35);
  });

  it("最後の 1 行に 2 秒以上かけ，行き過ぎずに止まる", () => {
    const lastRowAt = positions.findIndex((value) => value >= STOP_INDEX - 1);
    expect((stoppedAt - lastRowAt) * STEP_MS).toBeGreaterThan(2000);
    expect(Math.max(...positions)).toBe(STOP_INDEX);
    expect(reelPosition(TOTAL_MS * 10)).toBe(STOP_INDEX);
  });
});

describe("winnerGrowth", () => {
  it("止まってから間を置いて大きくなり，終わりに最大となる", () => {
    const stoppedMs = stoppedAt * STEP_MS;
    expect(winnerGrowth(0)).toBe(0);
    expect(winnerGrowth(stoppedMs + 700)).toBe(0);
    expect(winnerGrowth(stoppedMs + 1100)).toBeGreaterThan(0);
    expect(winnerGrowth(TOTAL_MS)).toBe(1);
    expect(winnerGrowth(TOTAL_MS * 10)).toBe(1);
  });
});
