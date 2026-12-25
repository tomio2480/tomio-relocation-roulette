import type { Reel } from "../core/draw";
import { reelPosition } from "../core/draw";
import type { Municipality } from "../core/municipality";
import { create } from "./dom";

const SPIN_DURATION_MS = 10_000;
/** 同時に見える行より前後 1 行ずつ多く持ち，端で消えたものから使い回す． */
const ROW_COUNT = 7;
/** 円筒の上で隣り合う行がなす角． */
const ROW_ANGLE = Math.PI / 7.5;
/** 画面の高さに対する円筒の半径（%）． */
const RADIUS = 62;

interface Row {
  readonly element: HTMLElement;
  readonly prefecture: HTMLElement;
  readonly name: HTMLElement;
}

/** 縦に流れる大画面のルーレット．見た目だけを受け持ち，結果は呼び出し側が文字で伝える． */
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

  /** 回っている途中なら，すぐに止まる位置まで進める． */
  skip(): void {
    this.#skipRequested = true;
  }

  async spin(reel: Reel): Promise<void> {
    this.#skipRequested = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.#root.classList.remove("is-stopped");
    const startedAt = performance.now();
    await new Promise<void>((resolve) => {
      const frame = (): void => {
        const elapsed = this.#skipRequested ? SPIN_DURATION_MS : performance.now() - startedAt;
        this.#render(reel, reelPosition(elapsed, SPIN_DURATION_MS, reel.stopIndex));
        if (elapsed >= SPIN_DURATION_MS) resolve();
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

  /** offset は中央からの行数で，列の先にあるものほど上に置く． */
  #place(row: Row, reel: Reel, index: number, offset: number): void {
    const municipality = this.#lookup.get(reel.codes[index] ?? "");
    row.prefecture.textContent = municipality?.prefecture ?? "";
    row.name.textContent = municipality?.name ?? "";
    row.element.classList.toggle("is-pink", index % 2 !== 0);
    row.element.classList.toggle("is-winner", index === reel.stopIndex);
    const angle = offset * ROW_ANGLE;
    const depth = Math.max(Math.cos(angle), 0);
    row.element.style.top = `${50 - Math.sin(angle) * RADIUS}%`;
    row.element.style.transform = `translateY(-50%) scale(${0.7 + 0.3 * depth}, ${depth})`;
    row.element.style.opacity = String(depth ** 1.5);
  }
}
