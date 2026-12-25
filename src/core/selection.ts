import type { AreaNode } from "./municipality";

export type CheckState = "all" | "some" | "none";

export function countSelected(node: AreaNode, selected: ReadonlySet<string>): number {
  return node.codes.filter((code) => selected.has(code)).length;
}

export function checkState(node: AreaNode, selected: ReadonlySet<string>): CheckState {
  const count = countSelected(node, selected);
  if (count === 0) return "none";
  return count === node.codes.length ? "all" : "some";
}

/** 括りをまとめて ON/OFF した新しい選択を返す． */
export function setNode(
  node: AreaNode,
  selected: ReadonlySet<string>,
  on: boolean,
): ReadonlySet<string> {
  const next = new Set(selected);
  for (const code of node.codes) {
    if (on) next.add(code);
    else next.delete(code);
  }
  return next;
}
