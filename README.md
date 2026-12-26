<!-- 本ファイルは利用案内のため「ですます調」で書く．この 1 ルールだけ無効化する． -->
<!-- textlint-disable ja-technical-writing/no-mix-dearu-desumasu -->

# 🎯 とみおの次の街ルーレット

とみおの次の移住先と勤務地を，並んだ 2 つのルーレットで発表するページです．
見た目は，パリ五輪の柔道混合団体で使われた抽選画面を参考にしています．
公開先は <https://tomio2480.github.io/tomio-relocation-roulette/> です．

## 📋 目次

- 🎮 2 つのモード
- 📤 結果の共有
- 📣 発表のしかた
- 🔒 答えの隠し方と限界
- 🛠 開発
- 🗾 市区町村データ
- 📄 ライセンス

## 🎮 2 つのモード

表 1. モードごとの動き

| モード | 出るもの | 選べる条件 |
|---|---|---|
| 実際のとみお | 2027 年 2 月 1 日からの移住先と勤務地 | 2 つの Secret が両方とも入っている |
| ランダム | 選んだ市区町村から，移住先と勤務地を 1 つずつ | いつでも選べる |

1 つのボタンで，移住先と勤務地の 2 つが同時に回ります．
ランダムでは，「2027 年 2 月 1 日から」のような開始日も入れられます．
開始日を空にすると，日付なしになります．

ランダムでは，北方四島の 6 村を含む全国 1,747 市区町村から出すものを選べます．
地方，都道府県，振興局や郡などの括りでまとめて ON/OFF できます．
出た名前を押すと，公式ページが新しいタブで開きます．
北方四島の村には公式ページがないため，北海道庁にある島の紹介ページを開きます．

## 📤 結果の共有

結果が出ると，その回を共有するボタンが出ます．

表 2. 端末ごとの共有方法

| 端末 | できること |
|---|---|
| スマートフォン | 2 つが並んだ，回し始めから結果までの動画を，端末の共有画面へ渡す |
| パソコン | X に再生リンクを投稿する，リンクをコピーする，動画を保存する |

再生リンクを開いた人は，同じ開始日，名前の並び，結果を再生できます．
リンクは書き換えられるため，ランダムの結果にだけ付けています．
動画はブラウザの中で作り，どこへも送りません．
MP4 を作れないブラウザでは，動画のボタンは出ません．

## 📣 発表のしかた

次の 2 つを，リポジトリの Settings にある Secrets and variables の Actions で登録します．

表 3. 登録する Secret

| 名前 | 内容 | 書き方の例 |
|---|---|---|
| `NEXT_HOME` | 移住先 | 北海道旭川市 |
| `NEXT_WORKPLACE` | 勤務地 | 東京都千代田区 |

1. 値は都道府県と市区町村だけで書きます．郡名と，政令指定都市の行政区は書きません．
   北海道の泊村だけは 2 つあるため，「北海道泊村（古宇郡）」のように郡名を付けます．
2. 登録したら，Actions の「Deploy to GitHub Pages」を手動で実行します．
   Secret を変えただけでは，公開中のページは変わりません．
3. 一覧にない名前を入れるとビルドが失敗し，公開中のページはそのまま残ります．

実際のとみおの開始日は，`src/core/start-date.ts` の `ANNOUNCED_START_DATE` で決めています．
変えるときは，`index.html` と `src/main.ts` の案内文も直します．

発表を取り下げるときは，Secret を削除してから同じ手順で実行します．

## 🔒 答えの隠し方と限界

GitHub Pages は，配信したファイルを誰でも取得できます．
Secret の値もビルドしたファイルに入るため，**発表する日まで登録しない** でください．
値は符号化してあり，ソースを眺めただけでは分かりません．
ただし暗号ではないため，解析すればルーレットを回す前に読めます．

## 🛠 開発

Node.js 26 を使います．

```bash
npm ci
npm run dev
```

発表モードを手元で試すときは，環境変数 `NEXT_HOME` と `NEXT_WORKPLACE` を付けて起動します．

```bash
npm run format
npm run complexity
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

動画の E2E には，パソコンに入っている Google Chrome を使います．
Playwright の Chromium は，MP4 に使う H.264 を扱えないためです．

`npm run complexity` には [cccc](https://github.com/moznion/cccc) が必要です．
関数ごとの複雑度が `cccc.toml` の上限を超えると失敗します．

要求と要件は [とみおの次の街ルーレット 要求・要件](docs/spec/requirements.md) にあります．

## 🗾 市区町村データ

[国土数値情報（行政区域データ）](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html)
の 2026 年 1 月 1 日時点版（国土交通省，CC BY 4.0）を加工して使っています．
更新するときは，全国版の ZIP から DBF を取り出して次を実行します．

```bash
node scripts/generate-municipalities.mjs path/to/N03-YYYYMMDD.dbf
```

合併などで件数が変わると失敗します．スクリプトとテストの期待値を見直してください．

公式ページの URL は，[Wikidata](https://www.wikidata.org/)（CC0）を元にしています．
次のスクリプトは，各ページを開いて名前を照合し，一覧を作り直します．

```bash
node scripts/generate-official-sites.mjs
```

照合できなかったものは一覧で表示され，書き出したデータから外れます．
正しい URL を確かめて `scripts/confirmed-sites.json` へ書き，もう一度実行してください．

## 📄 ライセンス

ソースコードは [MIT License](LICENSE) です．市区町村データは CC BY 4.0 に従います．
公式ページの URL の一覧は，CC0 の Wikidata を元にしています．
動画の作成に使う [Mediabunny](https://github.com/Vanilagy/mediabunny) は MPL 2.0 です．
