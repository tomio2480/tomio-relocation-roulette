/** 画面のドラムと動画の両方が使う，行の見え方の計算． */

/** 流す行をすべては描かない．同時に見えるのは一部だけのためである． */
export const ROW_COUNT = 7;
const ROW_ANGLE_RAD = Math.PI / 7.5;
const RADIUS_PERCENT = 62;
const WINNER_SCALE = 1.9;
const WINNER_MAX_WIDTH_RATIO = 0.94;
const LOSER_DIMMING = 0.45;

export interface RowPose {
  readonly topPercent: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly opacity: number;
}

export function visibleIndexes(position: number): readonly number[] {
  const first = Math.round(position) - Math.floor(ROW_COUNT / 2);
  return Array.from({ length: ROW_COUNT }, (_, offset) => first + offset);
}

/**
 * 当選行を最後に回す．大きくなったとき，上下の行の下に隠れるためである．
 * 見えていない当選行は加えない．行の位置は 15 行で 1 周し，遠くの行も画面の中に来るためである．
 */
export function paintOrder(position: number, winnerIndex: number): readonly number[] {
  const indexes = visibleIndexes(position);
  if (!indexes.includes(winnerIndex)) return indexes;
  return [...indexes.filter((index) => index !== winnerIndex), winnerIndex];
}

export function rowPose(rowsAboveCenter: number): RowPose {
  const angle = rowsAboveCenter * ROW_ANGLE_RAD;
  const depth = Math.max(Math.cos(angle), 0);
  return {
    topPercent: 50 - Math.sin(angle) * RADIUS_PERCENT,
    scaleX: 0.7 + 0.3 * depth,
    scaleY: depth,
    opacity: depth ** 1.5,
  };
}

/** 倍率は固定しない．長い名前が画面からはみ出すためである． */
export function winnerScale(growth: number, rowWidth: number, screenWidth: number): number {
  const largest = Math.min(WINNER_SCALE, (screenWidth * WINNER_MAX_WIDTH_RATIO) / rowWidth);
  return 1 + (largest - 1) * growth;
}

export function loserBrightness(growth: number): number {
  return 1 - LOSER_DIMMING * growth;
}
