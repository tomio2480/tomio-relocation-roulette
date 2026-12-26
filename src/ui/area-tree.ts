import type { AreaNode } from "../core/municipality";
import { checkState, countSelected } from "../core/selection";
import { create } from "./dom";

type OnToggle = (node: AreaNode, on: boolean) => void;

/** 中の行を最初からは作らない．1,747 件分の要素を一度に作ることになるためである． */
export class AreaTree {
  readonly #onToggle: OnToggle;
  readonly #refreshers: ((selected: ReadonlySet<string>) => void)[] = [];
  #selected: ReadonlySet<string> = new Set();

  constructor(root: HTMLElement, nodes: readonly AreaNode[], onToggle: OnToggle) {
    this.#onToggle = onToggle;
    root.replaceChildren(...nodes.map((node) => this.#createNode(node)));
  }

  update(selected: ReadonlySet<string>): void {
    this.#selected = selected;
    for (const refresh of this.#refreshers) refresh(selected);
  }

  #createNode(node: AreaNode): HTMLElement {
    const container = create("div", "area-node");
    const row = create("div", "area-row");
    row.append(this.#createCheckbox(node));
    container.append(row);
    if (node.children.length > 0) {
      const list = create("div", "area-children");
      list.role = "group";
      list.ariaLabel = node.label;
      list.hidden = true;
      row.append(this.#createCount(node), this.#createExpander(node, list));
      container.append(list);
    }
    return container;
  }

  #createCheckbox(node: AreaNode): HTMLElement {
    const label = create("label");
    const checkbox = create("input");
    checkbox.type = "checkbox";
    checkbox.addEventListener("change", () => {
      this.#onToggle(node, checkbox.checked);
    });
    label.append(checkbox, create("span", "", node.label));
    this.#addRefresher((selected) => {
      const state = checkState(node, selected);
      checkbox.checked = state === "all";
      checkbox.indeterminate = state === "some";
    });
    return label;
  }

  #createCount(node: AreaNode): HTMLElement {
    const count = create("span", "area-node-count");
    this.#addRefresher((selected) => {
      count.textContent = `${countSelected(node, selected)} / ${node.codes.length}`;
    });
    return count;
  }

  #createExpander(node: AreaNode, list: HTMLElement): HTMLElement {
    const button = create("button", "area-expander");
    button.type = "button";
    button.ariaLabel = `${node.label}の内訳`;
    button.ariaExpanded = "false";
    button.addEventListener("click", () => {
      if (list.childElementCount === 0) {
        list.append(...node.children.map((child) => this.#createNode(child)));
      }
      list.hidden = !list.hidden;
      button.ariaExpanded = String(!list.hidden);
    });
    return button;
  }

  #addRefresher(refresh: (selected: ReadonlySet<string>) => void): void {
    this.#refreshers.push(refresh);
    refresh(this.#selected);
  }
}
