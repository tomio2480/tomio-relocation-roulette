// Wikidata（CC0）の公式サイトを 1 件ずつ開いて確かめ，src/data/official-sites.json を作る．
// 使い方: node scripts/generate-official-sites.mjs
// 自動で確かめられないものは，人が確かめて scripts/confirmed-sites.json へ書く．そちらを優先する．
// 自動で採るのは，自治体用のドメインと，今の一覧とホストが同じものだけである．
import { readFileSync, writeFileSync } from "node:fs";

const ENDPOINT = "https://query.wikidata.org/sparql";
const USER_AGENT = "Mozilla/5.0 (compatible; official-site-check/1.0)";
const CONCURRENCY = 60;
const TIMEOUT_MS = 15_000;
/** city.example.co.jp のように，自治体でなくても取れる汎用の区分． */
const GENERAL_LABELS = new Set(["ac", "ad", "co", "ed", "go", "gr", "ne", "or"]);
const QUERY = `SELECT ?code ?label ?url WHERE {
  ?item wdt:P429 ?code ; p:P856 ?statement ; rdfs:label ?label .
  ?statement ps:P856 ?url ; wikibase:rank ?rank .
  FILTER(LANG(?label) = "ja")
  FILTER(?rank != wikibase:DeprecatedRank)
  FILTER NOT EXISTS { ?statement pq:P582 ?end }
}`;

const fromHere = (path) => new URL(path, import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(fromHere(path), "utf8"));

async function fetchCandidates() {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { accept: "application/sparql-results+json", "user-agent": USER_AGENT },
    body: new URLSearchParams({ query: QUERY }),
  });
  if (!response.ok) throw new Error(`Wikidata が ${response.status} を返しました`);
  const { results } = await response.json();
  // コードだけでは引かない．政令指定都市は，手元のデータでは先頭の行政区のコードを持つためである．
  return Map.groupBy(
    results.bindings.map(({ code, label, url }) => ({
      key: `${code.value.slice(0, 2)}${label.value}`,
      code: code.value.slice(0, 5),
      url: url.value,
    })),
    (row) => row.key,
  );
}

/** 小さいほど優先する．外国語版や担当課のページではなく，日本語のトップページを選ぶためである． */
function urlCost(value) {
  const url = new URL(value);
  const foreignDomain = url.hostname.endsWith(".jp") ? 0 : 1000;
  const subsite = url.hostname.startsWith("www") ? 0 : 100;
  return foreignDomain + subsite + url.pathname.length + url.search.length;
}

function pickUrl(rows, code) {
  const sameCode = rows.filter((row) => row.code === code);
  const pool = sameCode.length > 0 ? sameCode : rows;
  return pool.map((row) => row.url).sort((a, b) => urlCost(a) - urlCost(b))[0];
}

function decodeHtml(bytes, contentType) {
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 4096));
  const charset = /charset=["']?([\w-]+)/i.exec(`${contentType} ${head}`)?.[1] ?? "utf-8";
  return new TextDecoder(charset).decode(bytes);
}

async function openPage(url) {
  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT, "accept-language": "ja" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const html = decodeHtml(
    new Uint8Array(await response.arrayBuffer()),
    response.headers.get("content-type") ?? "",
  );
  const title = /<title[^>]*>([^<]*)/i.exec(html)?.[1]?.trim() ?? "";
  return { url: response.url, title };
}

/** 転送先は，ホストが変わったときだけ採る．同じホスト内の転送先は index.html などで変わりやすいためである． */
function settledUrl(requested, reached) {
  return new URL(requested).host === new URL(reached).host ? requested : reached;
}

/** ページ名だけでは採らない．誰でも書き換えられる Wikidata から，名前を載せた無関係なサイトが混ざり得るためである． */
function isTrustedHost(url, knownUrl) {
  const { host, hostname } = new URL(url);
  if (knownUrl !== undefined && new URL(knownUrl).host === host) return true;
  if (hostname.endsWith(".lg.jp")) return true;
  const area = /(?:^|\.)(?:city|town|vill)\.[\w-]+\.([a-z]+)\.jp$/.exec(hostname)?.[1];
  return area !== undefined && !GENERAL_LABELS.has(area);
}

function judge(item, url, title) {
  if (!title.normalize("NFKC").includes(item.name.normalize("NFKC"))) return title;
  return isTrustedHost(url, known[item.code]) ? "" : `未確認のドメイン: ${title}`;
}

async function checkSite(item) {
  const secure = item.url.replace(/^http:/, "https:");
  let reason = "";
  for (const url of new Set([secure, item.url])) {
    try {
      const page = await openPage(url);
      const settled = settledUrl(url, page.url);
      const problem = judge(item, settled, page.title);
      return { ...item, url: settled, ok: page.title !== "" && problem === "", reason: problem };
    } catch (error) {
      reason = String(error.cause?.code ?? error.message);
    }
  }
  return { ...item, ok: false, reason };
}

async function mapConcurrently(items, work) {
  const queue = items.entries();
  const results = [];
  const worker = async () => {
    for (const [index, item] of queue) results[index] = await work(item);
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return results;
}

const known = readJson("../src/data/official-sites.json");
const confirmed = readJson("./confirmed-sites.json");
const candidates = await fetchCandidates();
const targets = readJson("../src/data/municipalities.json")
  .flatMap((prefecture) => prefecture.groups.flatMap((group) => group.items))
  .map(([code, label]) => {
    const name = label.replace(/（.*$/, "");
    const url = pickUrl(candidates.get(code.slice(0, 2) + name) ?? [], code);
    return { code, name, url };
  });

const checked = await mapConcurrently(
  targets.filter((item) => !(item.code in confirmed)),
  (item) => (item.url === undefined ? { ...item, ok: false, reason: "候補なし" } : checkSite(item)),
);
const sites = Object.fromEntries([
  ...checked.filter((item) => item.ok).map((item) => [item.code, item.url]),
  ...Object.entries(confirmed),
]);
const failed = checked.filter((item) => !item.ok);
for (const { code, name, url, reason } of failed) console.log([code, name, url, reason].join("\t"));
if (failed.length > 0) {
  console.log(`${failed.length} 件は人が確かめ，confirmed-sites.json へ書いてください`);
}
const sorted = Object.entries(sites).sort(([a], [b]) => a.localeCompare(b));
writeFileSync(
  fromHere("../src/data/official-sites.json"),
  `{\n${sorted.map(([code, url]) => `  "${code}": ${JSON.stringify(url)}`).join(",\n")}\n}\n`,
);
console.log(`${sorted.length} 件を書き出しました`);
process.exitCode = failed.length > 0 ? 1 : 0;
