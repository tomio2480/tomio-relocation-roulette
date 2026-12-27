export interface Municipality {
  readonly code: string;
  readonly prefecture: string;
  readonly name: string;
}

export interface PrefectureRecord {
  readonly name: string;
  readonly groups: readonly {
    readonly name: string;
    readonly items: readonly (readonly [code: string, name: string])[];
  }[];
}

/** 配下の codes を木からその都度集めない．選択が変わるたびに全行で数え直すためである． */
export interface AreaNode {
  readonly id: string;
  readonly label: string;
  readonly children: readonly AreaNode[];
  readonly codes: readonly string[];
}

const REGIONS: readonly (readonly [region: string, prefectures: readonly string[]])[] = [
  ["東北", ["青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県"]],
  ["関東", ["茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県"]],
  [
    "中部",
    ["新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県"],
  ],
  ["近畿", ["三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県"]],
  ["中国", ["鳥取県", "島根県", "岡山県", "広島県", "山口県"]],
  ["四国", ["徳島県", "香川県", "愛媛県", "高知県"]],
  [
    "九州・沖縄",
    ["福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"],
  ],
];

export function listMunicipalities(records: readonly PrefectureRecord[]): Municipality[] {
  return records.flatMap((prefecture) =>
    prefecture.groups.flatMap((group) =>
      group.items.map(([code, name]) => ({ code, prefecture: prefecture.name, name })),
    ),
  );
}

/** 選択中の市区町村だけを残す．1 件も残らない括りと都道府県は除く． */
export function narrowRecords(
  records: readonly PrefectureRecord[],
  selected: ReadonlySet<string>,
): PrefectureRecord[] {
  return records
    .map((record) => ({
      name: record.name,
      groups: record.groups
        .map((group) => ({
          name: group.name,
          items: group.items.filter(([code]) => selected.has(code)),
        }))
        .filter((group) => group.items.length > 0),
    }))
    .filter((record) => record.groups.length > 0);
}

function branch(id: string, label: string, children: readonly AreaNode[]): AreaNode {
  return { id, label, children, codes: children.flatMap((child) => child.codes) };
}

function prefectureNode(record: PrefectureRecord): AreaNode {
  const groups = record.groups.map((group) =>
    branch(
      `${record.name}/${group.name}`,
      group.name,
      group.items.map(([code, name]) => ({ id: code, label: name, children: [], codes: [code] })),
    ),
  );
  return branch(record.name, record.name, groups);
}

/** 北海道には地方の段を置かない．都道府県と 1 対 1 になり，開く手間だけが増えるためである． */
export function buildAreaTree(records: readonly PrefectureRecord[]): AreaNode[] {
  const nodes = new Map(records.map((record) => [record.name, prefectureNode(record)]));
  const take = (name: string): AreaNode => {
    const node = nodes.get(name);
    if (node === undefined) throw new Error(`${name}のデータがありません`);
    return node;
  };
  return [
    take("北海道"),
    ...REGIONS.map(([region, names]) => branch(`地方/${region}`, region, names.map(take))),
  ];
}
