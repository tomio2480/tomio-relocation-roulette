import type { PrefectureRecord } from "../core/municipality";
import json from "./municipalities.json";

// JSON の型では [コード, 名前] の組が string[] に広がるため，生成時の形へ戻す．
export const records = json as unknown as readonly PrefectureRecord[];
