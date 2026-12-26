import type { Reel } from "../core/draw";
import type { Municipality } from "../core/municipality";
import { create } from "./dom";
import { Drum } from "./drum";
import type { Slot } from "./slots";
import { SECOND_TITLE_LINE, slotIcon } from "./slots";

/** 何のルーレットかを示す札と，題字と，ドラムをまとめた 1 台分． */
export class DrumUnit {
  readonly element: HTMLElement;
  readonly #screen: HTMLElement;
  readonly #drum: Drum;

  constructor(slot: Slot, lookup: ReadonlyMap<string, Municipality>) {
    const label = create("p", "unit-label");
    label.append(slotIcon(slot), slot.label);
    const drumRoot = create("div", "drum");
    this.#drum = new Drum(drumRoot, lookup);
    this.#screen = create("div", "screen");
    this.#screen.append(
      create("p", "screen-title", `${slot.title} ${SECOND_TITLE_LINE}`),
      drumRoot,
    );
    this.element = create("div", `unit ${slot.className}`);
    this.element.append(label, this.#screen);
  }

  showTitle(): void {
    this.#screen.classList.remove("is-running");
  }

  async spin(reel: Reel): Promise<void> {
    this.#screen.classList.add("is-running");
    await this.#drum.spin(reel);
  }

  skip(): void {
    this.#drum.skip();
  }
}
