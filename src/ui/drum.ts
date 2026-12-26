import type { Reel } from "../core/draw";
import { TOTAL_MS, reelPosition, winnerGrowth } from "../core/motion";
import type { Municipality } from "../core/municipality";
import { create } from "./dom";

/** 流す行をすべては要素にしない．同時に見えるのは一部だけのため，端で消えた行を使い回す． */
const ROW_COUNT = 7;
const ROW_ANGLE_RAD = Math.PI / 7.5;
const RADIUS_PERCENT = 62;
const WINNER_SCALE = 1.9;
const WINNER_MAX_WIDTH_RATIO = 0.94;
const LOSER_DIMMING = 0.45;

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
    const first = Math.round(position) - Math.floor(ROW_COUNT / 2);
    for (let index = first; index < first + ROW_COUNT; index += 1) {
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
    const angle = rowsAboveCenter * ROW_ANGLE_RAD;
    const depth = Math.max(Math.cos(angle), 0);
    row.element.style.top = `${50 - Math.sin(angle) * RADIUS_PERCENT}%`;
    row.element.style.transform = `translateY(-50%) scale(${0.7 + 0.3 * depth}, ${depth})`;
    row.element.style.opacity = String(depth ** 1.5);
  }

  #emphasize(growth: number): void {
    for (const row of this.#rows) {
      const isWinner = row.element.classList.contains("is-winner");
      row.element.style.filter = isWinner ? "" : `brightness(${1 - LOSER_DIMMING * growth})`;
      if (isWinner && growth > 0) {
        const scale = 1 + (this.#winnerScale(row) - 1) * growth;
        row.element.style.transform = `translateY(-50%) scale(${scale})`;
      }
    }
  }

  /** 倍率は固定しない．長い名前が画面からはみ出すためである． */
  #winnerScale(row: Row): number {
    const width = row.name.offsetLeft + row.name.offsetWidth - row.prefecture.offsetLeft;
    return Math.min(WINNER_SCALE, (this.#root.clientWidth * WINNER_MAX_WIDTH_RATIO) / width);
  }
}
