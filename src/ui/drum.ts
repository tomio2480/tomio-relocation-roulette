import type { Reel } from "../core/draw";
import { TOTAL_MS, reelPosition, winnerGrowth } from "../core/motion";
import type { Municipality } from "../core/municipality";
import { ROW_COUNT, loserBrightness, rowPose, visibleIndexes, winnerScale } from "../core/pose";
import { create } from "./dom";

interface Row {
  readonly element: HTMLElement;
  readonly prefecture: HTMLElement;
  readonly name: HTMLElement;
}

/** 結果をここでは読み上げない．流れる途中の名前まで支援技術へ伝わるためである． */
export class Drum {
  readonly #root: HTMLElement;
  readonly #lookup: ReadonlyMap<string, Municipality>;
  readonly #rows: readonly Row[];
  #skipRequested = false;

  constructor(root: HTMLElement, lookup: ReadonlyMap<string, Municipality>) {
    this.#root = root;
    this.#lookup = lookup;
    this.#rows = Array.from({ length: ROW_COUNT }, () => {
      const element = create("p", "drum-row");
      const prefecture = create("span", "drum-prefecture");
      const name = create("span", "drum-name");
      element.append(prefecture, name);
      return { element, prefecture, name };
    });
    root.replaceChildren(...this.#rows.map((row) => row.element));
  }

  skip(): void {
    this.#skipRequested = true;
  }

  async spin(reel: Reel): Promise<void> {
    this.#skipRequested = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.#root.classList.remove("is-stopped");
    const startedAt = performance.now();
    await new Promise<void>((resolve) => {
      const frame = (): void => {
        const elapsed = this.#skipRequested ? TOTAL_MS : performance.now() - startedAt;
        this.#render(reel, reelPosition(elapsed));
        this.#emphasize(winnerGrowth(elapsed));
        if (elapsed >= TOTAL_MS) resolve();
        else requestAnimationFrame(frame);
      };
      frame();
    });
    this.#root.classList.add("is-stopped");
  }

  #render(reel: Reel, position: number): void {
    for (const index of visibleIndexes(position)) {
      // 端で消えた行の要素を，反対側の行に使い回す．
      const row = this.#rows[((index % ROW_COUNT) + ROW_COUNT) % ROW_COUNT];
      if (row !== undefined) this.#place(row, reel, index, index - position);
    }
  }

  #place(row: Row, reel: Reel, index: number, rowsAboveCenter: number): void {
    const municipality = this.#lookup.get(reel.codes[index] ?? "");
    row.prefecture.textContent = municipality?.prefecture ?? "";
    row.name.textContent = municipality?.name ?? "";
    row.element.classList.toggle("is-pink", index % 2 !== 0);
    row.element.classList.toggle("is-winner", index === reel.stopIndex);
    const pose = rowPose(rowsAboveCenter);
    row.element.style.top = `${pose.topPercent}%`;
    row.element.style.transform = `translateY(-50%) scale(${pose.scaleX}, ${pose.scaleY})`;
    row.element.style.opacity = String(pose.opacity);
  }

  #emphasize(growth: number): void {
    for (const row of this.#rows) {
      const isWinner = row.element.classList.contains("is-winner");
      row.element.style.filter = isWinner ? "" : `brightness(${loserBrightness(growth)})`;
      if (isWinner && growth > 0) {
        const width = row.name.offsetLeft + row.name.offsetWidth - row.prefecture.offsetLeft;
        const scale = winnerScale(growth, width, this.#root.clientWidth);
        row.element.style.transform = `translateY(-50%) scale(${scale})`;
      }
    }
  }
}
