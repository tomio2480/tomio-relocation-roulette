import type { Municipality } from "./municipality";

export interface Announcement {
  readonly home: string;
  readonly workplace: string;
}

const CODE_LENGTH = 5;
export const KEY_LENGTH = CODE_LENGTH * 2;

function unifySpelling(name: string): string {
  return name.normalize("NFKC").replace(/\s/g, "").replaceAll("ケ", "ヶ");
}

function findCode(
  variable: string,
  value: string,
  municipalities: readonly Municipality[],
): string {
  const found = municipalities.find((item) => unifySpelling(item.prefecture + item.name) === value);
  if (found === undefined) {
    // 公開リポジトリのログに残るため，入力された値はメッセージへ含めない．
    throw new Error(
      `${variable} が市区町村の一覧にありません．「北海道旭川市」のように都道府県と市区町村だけを書いてください（政令指定都市の行政区は書きません．郡名は，同じ名前が 2 つある泊村だけ「北海道泊村（古宇郡）」のように付けます）`,
    );
  }
  return found.code;
}

/** 片方だけでは発表しない．答えのない回が混ざるためである． */
export function resolveAnnouncement(
  home: string | undefined,
  workplace: string | undefined,
  municipalities: readonly Municipality[],
): Announcement | null {
  const homeName = unifySpelling(home ?? "");
  const workplaceName = unifySpelling(workplace ?? "");
  if (homeName === "" || workplaceName === "") return null;
  return {
    home: findCode("NEXT_HOME", homeName, municipalities),
    workplace: findCode("NEXT_WORKPLACE", workplaceName, municipalities),
  };
}

/**
 * 平文では埋め込まない．ソースを眺めただけで答えが分かるためである．
 * 本格的な暗号も使わない．復号の鍵まで配信することになり，隠せる強さが変わらないためである．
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
