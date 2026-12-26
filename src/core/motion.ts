/**
 * 数値はパリ五輪の抽選映像から測った．根拠は docs/notes/2026-12-26-reel-motion.md にある．
 * 一般的な ease-out の曲線は使わない．最後の 1 行が速く過ぎ，止まりかけの間が出ないためである．
 */
const PULL_BACK_ROWS = 2;
const TOP_SPEED = 12;

/** 引き戻しても，画面の上下に出る行が足りなくならない位置から始める． */
export const START_INDEX = 5;
export const STOP_INDEX = 58;

/** 題字が消え，並んだ名前が出て，いったん静止している時間． */
const HOLD_SECONDS = 2.2;
const PULL_BACK_SECONDS = 0.4;
const PULLED_REST_SECONDS = 0.3;
const SPEED_UP_SECONDS = 0.4;
const SLOW_DOWN_SECONDS = 10;
const STOPPED_REST_SECONDS = 0.8;
const GROW_SECONDS = 0.6;

const PULLED_INDEX = START_INDEX - PULL_BACK_ROWS;
const SPEED_UP_ROWS = (TOP_SPEED * SPEED_UP_SECONDS) / 2;
const CRUISE_SECONDS =
  (STOP_INDEX - PULLED_INDEX - SPEED_UP_ROWS - rowsLeft(SLOW_DOWN_SECONDS)) / TOP_SPEED;

const PULL_BACK_AT = HOLD_SECONDS;
const SPEED_UP_AT = PULL_BACK_AT + PULL_BACK_SECONDS + PULLED_REST_SECONDS;
const STOP_AT = SPEED_UP_AT + SPEED_UP_SECONDS + CRUISE_SECONDS + SLOW_DOWN_SECONDS;
const GROW_AT = STOP_AT + STOPPED_REST_SECONDS;

export const TOTAL_MS = (GROW_AT + GROW_SECONDS) * 1000;

/** 止まるまでの秒数から，残りの行数を出す．2 乗の項が止まりかけを，6 乗の項が序盤の急な減速を担う． */
function rowsLeft(secondsLeft: number): number {
  return 0.19 * secondsLeft ** 2 + 1.367e-5 * secondsLeft ** 6;
}

function smoothProgress(seconds: number, duration: number): number {
  const progress = Math.min(Math.max(seconds / duration, 0), 1);
  return progress * progress * (3 - 2 * progress);
}

function slowingPosition(secondsLeft: number): number {
  const slowing = Math.min(secondsLeft, SLOW_DOWN_SECONDS);
  return STOP_INDEX - rowsLeft(slowing) - TOP_SPEED * (secondsLeft - slowing);
}

export function reelPosition(elapsedMs: number): number {
  const seconds = elapsedMs / 1000;
  const speedingUp = seconds - SPEED_UP_AT;
  if (speedingUp <= 0) {
    return START_INDEX - PULL_BACK_ROWS * smoothProgress(seconds - PULL_BACK_AT, PULL_BACK_SECONDS);
  }
  if (speedingUp < SPEED_UP_SECONDS) {
    return PULLED_INDEX + SPEED_UP_ROWS * (speedingUp / SPEED_UP_SECONDS) ** 2;
  }
  return slowingPosition(Math.max(STOP_AT - seconds, 0));
}

/** 題字の濃さ．画面では src/style.css の appear が同じ時刻で動く．動画でだけ使う． */
export function titleOpacity(elapsedMs: number): number {
  return 1 - smoothProgress(elapsedMs / 1000 - 0.3, 0.6);
}

/** 名前の濃さ．題字と同じく，動画でだけ使う． */
export function namesOpacity(elapsedMs: number): number {
  return smoothProgress(elapsedMs / 1000 - 0.9, 0.6);
}

/** 止まった行の大きくなり具合．0 から 1 までの値を返す． */
export function winnerGrowth(elapsedMs: number): number {
  return smoothProgress(elapsedMs / 1000 - GROW_AT, GROW_SECONDS);
}
