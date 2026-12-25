export type RandomUint32 = () => number;

export interface Reel {
  readonly codes: readonly string[];
  readonly stopIndex: number;
}

const UINT32_RANGE = 2 ** 32;
const STOP_INDEX = 60;
const ROWS_BEYOND_WINNER = 4;

export const cryptoRandom: RandomUint32 = () =>
  crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

export function randomInt(limit: number, random: RandomUint32): number {
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new RangeError("抽選の候補がありません");
  }
  // 乱数をそのまま limit で割った余りにはしない．小さい値がわずかに出やすくなるためである．
  const usable = UINT32_RANGE - (UINT32_RANGE % limit);
  let value = random();
  while (value >= usable) value = random();
  return value % limit;
}

export function pickOne(pool: readonly string[], random: RandomUint32): string {
  const picked = pool[randomInt(pool.length, random)];
  if (picked === undefined) throw new RangeError("抽選の候補がありません");
  return picked;
}

/** 候補の全件は流さない．件数によって回る速さが変わってしまうためである． */
export function buildReel(pool: readonly string[], winner: string, random: RandomUint32): Reel {
  if (!pool.includes(winner)) {
    throw new RangeError("当選者が候補に含まれていません");
  }
  const pickExcept = (neighbor: string | undefined): string => {
    if (pool.length === 1) return winner;
    let picked = pickOne(pool, random);
    while (picked === neighbor) picked = pickOne(pool, random);
    return picked;
  };
  // 先頭から順には選ばない．候補が 2 件だと，当選者の手前で重なりを避けられないことがある．
  const before: string[] = [];
  for (let i = 0; i < STOP_INDEX; i += 1) before.push(pickExcept(before.at(-1) ?? winner));
  const after: string[] = [];
  for (let i = 0; i < ROWS_BEYOND_WINNER; i += 1) after.push(pickExcept(after.at(-1) ?? winner));
  return { codes: [...before.reverse(), winner, ...after], stopIndex: STOP_INDEX };
}

export function reelPosition(elapsed: number, duration: number, stopIndex: number): number {
  const progress = Math.min(Math.max(elapsed / duration, 0), 1);
  return stopIndex * (1 - (1 - progress) ** 3);
}
