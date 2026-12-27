import { STOP_INDEX } from "./motion";

export type RandomUint32 = () => number;

export interface Reel {
  readonly codes: readonly string[];
  readonly stopIndex: number;
}

const UINT32_RANGE = 2 ** 32;
const ROWS_BEYOND_WINNER = 4;
export const REEL_LENGTH = STOP_INDEX + 1 + ROWS_BEYOND_WINNER;

export const cryptoRandom: RandomUint32 = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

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

/**
 * 止まる間際の指定．結果，1 つ前，2 つ前と，止まる位置から遡る順に候補を並べる．
 * 候補が 1 件ならその街に決まり，undefined なら全体から選ぶ．
 */
export type Ending = readonly (readonly string[] | undefined)[];

/** 候補の全件は流さない．件数によって回る速さが変わってしまうためである． */
export function buildReel(pool: readonly string[], ending: Ending, random: RandomUint32): Reel {
  const pickBeside = (
    candidates: readonly string[],
    neighbors: readonly (string | undefined)[],
  ): string => {
    const fresh = candidates.filter((code) => !neighbors.includes(code));
    // 候補が 1 件のときや，同じ街を続けて指定したときは，重なりを避けられない．
    return pickOne(fresh.length > 0 ? fresh : candidates, random);
  };
  const decided = (index: number): string | undefined =>
    ending[index]?.length === 1 ? ending[index][0] : undefined;
  // 先頭から順には選ばない．候補が 2 件だと，結果の手前で重なりを避けられないことがある．
  const backward: string[] = [];
  for (let i = 0; i <= STOP_INDEX; i += 1) {
    backward.push(pickBeside(ending[i] ?? pool, [backward.at(-1), decided(i + 1)]));
  }
  const after: string[] = [];
  for (let i = 0; i < ROWS_BEYOND_WINNER; i += 1) {
    after.push(pickBeside(pool, [after.at(-1) ?? backward[0]]));
  }
  return { codes: [...backward.reverse(), ...after], stopIndex: STOP_INDEX };
}
