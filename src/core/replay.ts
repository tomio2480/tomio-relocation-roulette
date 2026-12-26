import type { Reel } from "./draw";
import { REEL_LENGTH } from "./draw";
import { STOP_INDEX } from "./motion";

const HASH_PREFIX = "#replay=";
/** 記号を使わない．投稿先によっては，記号の手前でリンクが切れるためである． */
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const CHARS_PER_CODE = 3;
const CODE_LENGTH = 5;

function encodeCode(code: string): string {
  let rest = Number(code);
  let encoded = "";
  for (let i = 0; i < CHARS_PER_CODE; i += 1) {
    encoded = DIGITS.charAt(rest % DIGITS.length) + encoded;
    rest = Math.floor(rest / DIGITS.length);
  }
  return encoded;
}

function decodeCode(encoded: string): string {
  const value = Array.from(encoded).reduce(
    (sum, char) => sum * DIGITS.length + DIGITS.indexOf(char),
    0,
  );
  return String(value).padStart(CODE_LENGTH, "0");
}

export function hasReplay(hash: string): boolean {
  return hash.startsWith(HASH_PREFIX);
}

/** 一覧での番号ではなくコードを入れる．一覧が変わると，過去のリンクが別の街を指すためである． */
export function encodeReplay(reel: Reel): string {
  return HASH_PREFIX + reel.codes.map(encodeCode).join("");
}

/** 誰でも書き換えられる値のため，一覧にないコードが 1 つでもあれば受け付けない． */
export function decodeReplay(hash: string, known: { has(code: string): boolean }): Reel | null {
  const body = hash.slice(HASH_PREFIX.length);
  if (!hasReplay(hash) || !/^[0-9A-Za-z]*$/.test(body)) return null;
  if (body.length !== REEL_LENGTH * CHARS_PER_CODE) return null;
  const codes = Array.from({ length: REEL_LENGTH }, (_, i) =>
    decodeCode(body.slice(i * CHARS_PER_CODE, (i + 1) * CHARS_PER_CODE)),
  );
  return codes.every((code) => known.has(code)) ? { codes, stopIndex: STOP_INDEX } : null;
}
