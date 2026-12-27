import type { AreaNode } from "../core/municipality";
import { setNode } from "../core/selection";
import { AreaTree } from "./area-tree";
import { create } from "./dom";
import type { Slot } from "./slots";
import { slotIcon } from "./slots";

interface AreaPanelOptions {
  readonly slot: Slot;
  readonly other: Slot;
  readonly nodes: readonly AreaNode[];
  readonly otherSelected: () => ReadonlySet<string>;
  readonly onChange: (selected: ReadonlySet<string>) => void;
}

/** 1 台分の，出す市区町村を選ぶ欄． */
export class AreaPanel {
  readonly element = create("fieldset", "area-panel");
  readonly #count = create("p", "area-count");
  readonly #tree: AreaTree;
  readonly #onChange: AreaPanelOptions["onChange"];
  #selected: ReadonlySet<string> = new Set();

  constructor({ slot, other, nodes, otherSelected, onChange }: AreaPanelOptions) {
    this.#onChange = onChange;
    const treeRoot = create("div");
    this.#tree = new AreaTree(treeRoot, nodes, (node, on) => {
      this.select(setNode(node, this.#selected, on));
    });
    const legend = create("legend");
    legend.append(slotIcon(slot), slot.label);
    const actions = create("div", "area-actions");
    actions.append(
      this.#createButton("すべて選ぶ", () => new Set(nodes.flatMap((node) => node.codes))),
      this.#createButton("すべて外す", () => new Set()),
      this.#createButton(`${other.label}と同じにする`, otherSelected),
    );
    this.element.classList.add(slot.className);
    this.element.append(legend, this.#count, actions, treeRoot);
  }

  get selected(): ReadonlySet<string> {
    return this.#selected;
  }

  select(next: ReadonlySet<string>): void {
    this.#selected = next;
    this.#tree.update(next);
    const isEmpty = next.size === 0;
    this.#count.textContent = isEmpty
      ? "1 件以上選ぶと回せます"
      : `${next.size.toLocaleString("ja-JP")} 件を選択中`;
    this.#count.classList.toggle("is-empty", isEmpty);
    this.#onChange(next);
  }

  #createButton(label: string, selection: () => ReadonlySet<string>): HTMLElement {
    const button = create("button", "", label);
    button.type = "button";
    button.addEventListener("click", () => {
      this.select(selection());
    });
    return button;
  }
}
