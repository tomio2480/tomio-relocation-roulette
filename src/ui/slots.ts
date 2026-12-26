/** 2 つのルーレットの見分け方．色だけに頼らず，名前と絵でも区別する． */
export interface Slot {
  readonly label: string;
  readonly title: string;
  readonly className: string;
  readonly color: string;
  /** 24 x 24 の枠に描く SVG の path．抜きの部分は evenodd で塗り分ける． */
  readonly icon: string;
}

export const HOME: Slot = {
  label: "移住先",
  title: "NEXT HOME",
  className: "is-home",
  color: "#ffb74d",
  icon: "M12 2.5 1.5 12H4.5V21.5H10V15H14V21.5H19.5V12H22.5Z",
};

export const WORKPLACE: Slot = {
  label: "勤務地",
  title: "NEXT WORKPLACE",
  className: "is-workplace",
  color: "#81e0a0",
  icon: "M4 2.5H20V21.5H14V17H10V21.5H4ZM7 5.5V8H10V5.5ZM14 5.5V8H17V5.5ZM7 11V13.5H10V11ZM14 11V13.5H17V11Z",
};

export const SECOND_TITLE_LINE = "DECISION CONTEST";

const SVG = "http://www.w3.org/2000/svg";

/** 隣に必ず名前を書くため，絵は支援技術から隠す． */
export function slotIcon(slot: Slot): SVGSVGElement {
  const icon = document.createElementNS(SVG, "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  icon.classList.add("slot-icon");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", slot.icon);
  path.setAttribute("fill-rule", "evenodd");
  icon.append(path);
  return icon;
}
