// 国土数値情報「行政区域データ」の DBF から src/data/municipalities.json を作る．
// 使い方: node scripts/generate-municipalities.mjs <N03-YYYYMMDD.dbf>
import { readFileSync, writeFileSync } from "node:fs";

const NORTHERN_TERRITORIES = /^0169[5-9]$|^01700$/;
const EXPECTED_COUNT = 1747;

const [dbfPath] = process.argv.slice(2);
if (dbfPath === undefined) {
  throw new Error("DBF ファイルのパスを指定してください");
}

function readRows(buffer) {
  const recordCount = buffer.readUInt32LE(4);
  const headerSize = buffer.readUInt16LE(8);
  const recordSize = buffer.readUInt16LE(10);
  const fields = [];
  for (let at = 32; buffer[at] !== 0x0d; at += 32) {
    const name = buffer.toString("latin1", at, at + 11).replace(/\0.*$/, "");
    fields.push({ name, size: buffer[at + 16] });
  }
  return Array.from({ length: recordCount }, (_, index) => {
    let at = headerSize + index * recordSize + 1;
    return Object.fromEntries(
      fields.map(({ name, size }) => {
        const value = buffer.toString("utf8", at, at + size).trim();
        at += size;
        return [name, value];
      }),
    );
  });
}

function groupName(row) {
  // 根室振興局へは入れない．6 村だけをまとめて ON/OFF できなくなるためである．
  if (NORTHERN_TERRITORIES.test(row.N03_007)) return "北方四島";
  if (row.N03_002 !== "") return row.N03_002;
  if (row.N03_003 !== "") return row.N03_003;
  if (row.N03_004.endsWith("区")) return "特別区";
  if (row.N03_004.endsWith("市")) return "市部";
  return "島しょ部";
}

const municipalities = new Map();
for (const row of readRows(readFileSync(dbfPath))) {
  if (row.N03_007 === "") continue;
  if (!/[市区町村]$/.test(row.N03_004)) continue;
  // 行政区を 1 件ずつは残さない．政令指定都市だけが抽選で当たりやすくなるためである．
  const key = `${row.N03_001}${row.N03_002}${row.N03_003}${row.N03_004}`;
  const known = municipalities.get(key);
  if (known === undefined || row.N03_007 < known.code) {
    municipalities.set(key, {
      code: row.N03_007,
      prefecture: row.N03_001,
      group: groupName(row),
      district: row.N03_003,
      name: row.N03_004,
    });
  }
}
if (municipalities.size !== EXPECTED_COUNT) {
  throw new Error(`市区町村が ${EXPECTED_COUNT} 件のはずですが ${municipalities.size} 件です`);
}

const sameNames = Map.groupBy(municipalities.values(), (item) => `${item.prefecture}${item.name}`);
function label({ prefecture, name, district }) {
  const isUnique = sameNames.get(`${prefecture}${name}`).length === 1;
  return isUnique ? name : `${name}（${district}）`;
}

const prefectures = new Map();
for (const item of [...municipalities.values()].sort((a, b) => a.code.localeCompare(b.code))) {
  const groups = prefectures.get(item.prefecture) ?? new Map();
  prefectures.set(item.prefecture, groups);
  const items = groups.get(item.group) ?? [];
  groups.set(item.group, items);
  items.push([item.code, label(item)]);
}
const output = [...prefectures].map(([name, groups]) => ({
  name,
  groups: [...groups].map(([groupLabel, items]) => ({ name: groupLabel, items })),
}));
writeFileSync(
  new URL("../src/data/municipalities.json", import.meta.url),
  `[\n${output.map((prefecture) => JSON.stringify(prefecture)).join(",\n")}\n]\n`,
);
console.log(`${municipalities.size} 件を書き出しました`);
