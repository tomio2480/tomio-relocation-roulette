/** 0 以上 2^32 未満の整数を返す乱数源． */
export type RandomUint32 = () => number;

/** ドラムに流す市区町村コードの列．stopIndex の位置で止まる． */
export interface Reel {
  readonly codes: readonly string[];
  readonly stopIndex: number;
}

const UINT32_RANGE = 2 ** 32;
const STOP_INDEX = 60;
/** 止まったときに，当選者の先に見えている分． */
const TRAILING_COUNT = 4;

export const cryptoRandom: RandomUint32 = () =>
  crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

/** 0 以上 limit 未満の整数を偏りなく返す． */
export function randomInt(limit: number, random: RandomUint32): number {
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new RangeError("抽選の候補がありません");
  }
  // 割り切れない余りの部分を捨てないと，小さい値がわずかに出やすくなる．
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

/** 当選者で止まる列を作る．当選者以外は見せるためだけに候補から選ぶ． */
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
  // 当選者から前後へ伸ばすと，隣り合う重なりを直前の 1 件だけ見て避けられる．
  const before: string[] = [];
  for (let i = 0; i < STOP_INDEX; i += 1) before.push(pickExcept(before.at(-1) ?? winner));
  const after: string[] = [];
  for (let i = 0; i < TRAILING_COUNT; i += 1) after.push(pickExcept(after.at(-1) ?? winner));
  return { codes: [...before.reverse(), winner, ...after], stopIndex: STOP_INDEX };
}

/** 経過時間から，中央に来ている列の位置を求める．速く始まり，止まる間際はゆっくり進む． */
export function reelPosition(elapsed: number, duration: number, stopIndex: number): number {
  const progress = Math.min(Math.max(elapsed / duration, 0), 1);
  return stopIndex * (1 - (1 - progress) ** 3);
}
