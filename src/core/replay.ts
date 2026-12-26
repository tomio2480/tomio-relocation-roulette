import type { Reel } from "./draw";
import { REEL_LENGTH } from "./draw";
import { STOP_INDEX } from "./motion";
import { isStartDate } from "./start-date";

const HASH_PREFIX = "#replay=";
/** 記号を使わない．投稿先によっては，記号の手前でリンクが切れるためである． */
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const CHARS_PER_CODE = 3;
const CODE_LENGTH = 5;
const NO_DATE = "00000000";
const BODY = new RegExp(`^\\d{${NO_DATE.length}}[0-9A-Za-z]{${REEL_LENGTH * 2 * CHARS_PER_CODE}}$`);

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

export interface ReelPair {
  readonly home: Reel;
  readonly workplace: Reel;
}

export interface Replay extends ReelPair {
  /** 開始日．決めずに回したときは空文字． */
  readonly startDate: string;
}

export function hasReplay(hash: string): boolean {
  return hash.startsWith(HASH_PREFIX);
}

/** 一覧での番号ではなくコードを入れる．一覧が変わると，過去のリンクが別の街を指すためである． */
export function encodeReplay({ home, workplace, startDate }: Replay): string {
  const date = startDate === "" ? NO_DATE : startDate.replaceAll("-", "");
  return HASH_PREFIX + date + [...home.codes, ...workplace.codes].map(encodeCode).join("");
}

function decodeDate(digits: string): string | null {
  if (digits === NO_DATE) return "";
  const date = digits.replace(/^(.{4})(.{2})(.{2})$/, "$1-$2-$3");
  return isStartDate(date) ? date : null;
}

/** 誰でも書き換えられる値のため，日付が誤りか，一覧にないコードが 1 つでもあれば受け付けない． */
export function decodeReplay(hash: string, known: { has(code: string): boolean }): Replay | null {
  const body = hash.slice(HASH_PREFIX.length);
  if (!hasReplay(hash) || !BODY.test(body)) return null;
  const startDate = decodeDate(body.slice(0, NO_DATE.length));
  const codes = Array.from({ length: REEL_LENGTH * 2 }, (_, i) =>
    decodeCode(body.slice(NO_DATE.length).slice(i * CHARS_PER_CODE, (i + 1) * CHARS_PER_CODE)),
  );
  if (startDate === null || !codes.every((code) => known.has(code))) return null;
  return {
    home: { codes: codes.slice(0, REEL_LENGTH), stopIndex: STOP_INDEX },
    workplace: { codes: codes.slice(REEL_LENGTH), stopIndex: STOP_INDEX },
    startDate,
  };
}
