import type { Municipality } from "./municipality";

/** 発表する移住先と勤務地の市区町村コード． */
export interface Announcement {
  readonly home: string;
  readonly workplace: string;
}

const CODE_LENGTH = 5;
export const KEY_LENGTH = CODE_LENGTH * 2;

/** 表記の揺れ（空白・全角と半角・ケとヶ）をそろえる． */
function normalize(name: string): string {
  return name.normalize("NFKC").replace(/\s/g, "").replaceAll("ケ", "ヶ");
}

function findCode(
  variable: string,
  value: string,
  municipalities: readonly Municipality[],
): string {
  const found = municipalities.find((item) => normalize(item.prefecture + item.name) === value);
  if (found === undefined) {
    // 公開リポジトリのログに残るため，入力された値はメッセージへ含めない．
    throw new Error(
      `${variable} が市区町村の一覧にありません．「北海道旭川市」のように都道府県と市区町村だけを書いてください（郡名と政令指定都市の行政区は書きません）`,
    );
  }
  return found.code;
}

/** Secret の値を市区町村コードへ直す．どちらかが空なら発表しない． */
export function resolveAnnouncement(
  home: string | undefined,
  workplace: string | undefined,
  municipalities: readonly Municipality[],
): Announcement | null {
  const homeName = normalize(home ?? "");
  const workplaceName = normalize(workplace ?? "");
  if (homeName === "" || workplaceName === "") return null;
  return {
    home: findCode("NEXT_HOME", homeName, municipalities),
    workplace: findCode("NEXT_WORKPLACE", workplaceName, municipalities),
  };
}

/**
 * ソースの流し見で答えが分からないようにする．
 * 鍵も一緒に配信するため暗号ではなく，解析すれば誰でも元へ戻せる．
 */
export function encodeAnnouncement(value: Announcement | null, key: Uint8Array): string {
  if (value === null) return "";
  if (key.length !== KEY_LENGTH) throw new RangeError(`鍵は ${KEY_LENGTH} バイトにしてください`);
  const plain = new TextEncoder().encode(value.home + value.workplace);
  const masked = plain.map((byte, index) => byte ^ (key[index] ?? 0));
  return btoa(String.fromCharCode(...key, ...masked));
}

export function decodeAnnouncement(encoded: string): Announcement | null {
  if (encoded === "") return null;
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  const key = bytes.subarray(0, KEY_LENGTH);
  const codes = new TextDecoder().decode(
    bytes.slice(KEY_LENGTH).map((byte, index) => byte ^ (key[index] ?? 0)),
  );
  return { home: codes.slice(0, CODE_LENGTH), workplace: codes.slice(CODE_LENGTH) };
}
