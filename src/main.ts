import type { Ending, Reel } from "./core/draw";
import { buildReel, cryptoRandom } from "./core/draw";
import type { Municipality } from "./core/municipality";
import { buildAreaTree, listMunicipalities, narrowRecords } from "./core/municipality";
import { postText } from "./core/post";
import type { ReelPair, Replay } from "./core/replay";
import { decodeReplay, encodeReplay, hasReplay } from "./core/replay";
import { setNode } from "./core/selection";
import { formatStartDate, isStartDate, movingHeadline } from "./core/start-date";
import { officialSites, records } from "./data/records";
import { AreaTree } from "./ui/area-tree";
import { byId, create } from "./ui/dom";
import { DrumUnit } from "./ui/drum-unit";
import { EndingPicker } from "./ui/ending-picker";
import type { ShareOffer } from "./ui/share-panel";
import { SharePanel } from "./ui/share-panel";
import type { Slot } from "./ui/slots";
import { HOME, WORKPLACE, slotIcon } from "./ui/slots";

type Mode = "fixed" | "random";

const municipalities = listMunicipalities(records);
const allCodes = municipalities.map((item) => item.code);
const lookup = new Map<string, Municipality>(municipalities.map((item) => [item.code, item]));

const modeField = byId("mode", HTMLFieldSetElement);
const lead = byId("lead", HTMLElement);
const headline = byId("stage-heading", HTMLElement);
const startDateField = byId("start-date-field", HTMLFieldSetElement);
const startDateInput = byId("start-date", HTMLInputElement);
const spinButton = byId("spin", HTMLButtonElement);
const skipButton = byId("skip", HTMLButtonElement);
const results = byId("results", HTMLElement);
const linkNote = byId("link-note", HTMLElement);
const leaveReplayButton = byId("leave-replay", HTMLButtonElement);
const status = byId("status", HTMLElement);
const areas = byId("areas", HTMLElement);
const areaControls = byId("area-controls", HTMLFieldSetElement);
const areaCount = byId("area-count", HTMLElement);
const picks = byId("picks", HTMLDetailsElement);
const pickControls = byId("pick-controls", HTMLFieldSetElement);
const homePicker = new EndingPicker(HOME);
const workplacePicker = new EndingPicker(WORKPLACE);
byId("pickers", HTMLElement).replaceChildren(homePicker.element, workplacePicker.element);
const replayNote = byId("replay-note", HTMLElement);
const homeUnit = new DrumUnit(HOME, lookup);
const workplaceUnit = new DrumUnit(WORKPLACE, lookup);
const units = [homeUnit, workplaceUnit];
byId("drums", HTMLElement).replaceChildren(...units.map((unit) => unit.element));
const sharePanel = new SharePanel(lookup);

let mode: Mode = "random";
let selected: ReadonlySet<string> = new Set(allCodes);
let drawn: ReelPair | null = null;
let replay: Replay | null = decodeReplay(location.hash, lookup);
let spinning = false;

const tree = new AreaTree(byId("area-tree", HTMLElement), buildAreaTree(records), (node, on) => {
  select(setNode(node, selected, on));
});

function showsFixed(): boolean {
  return mode === "fixed" && replay === null;
}

/** 開始日．決まっていないときは空文字． */
function startDate(): string {
  if (replay !== null) return replay.startDate;
  // 年を打っている途中の「0002 年」なども通知されるため，範囲の外は未入力として扱う．
  return startDateInput.validity.valid && isStartDate(startDateInput.value)
    ? startDateInput.value
    : "";
}

function winnerOf(reel: Reel): string {
  return reel.codes[reel.stopIndex] ?? "";
}

function fullName(code: string): string {
  const item = lookup.get(code);
  return item === undefined ? "" : item.prefecture + item.name;
}

function resultSentence(pair: ReelPair): string {
  const since = startDate() === "" ? "" : `${formatStartDate(startDate())}から，`;
  const home = fullName(winnerOf(pair.home));
  const workplace = fullName(winnerOf(pair.workplace));
  return `${since}${HOME.label}は${home}，${WORKPLACE.label}は${workplace}です．`;
}

function select(next: ReadonlySet<string>): void {
  selected = next;
  tree.update(next);
  const narrowed = narrowRecords(records, next);
  homePicker.update(narrowed);
  workplacePicker.update(narrowed);
  render();
}

function buttonLabel(): string {
  if (spinning) return "回転中";
  if (replay !== null) return drawn === null ? "再生する" : "もう一度再生する";
  return drawn === null ? "ルーレットを回す" : "もう一度回す";
}

/** 同じタブでは開かない．戻ったときに，出した結果と選択が消えるためである． */
function officialLink(code: string): HTMLElement {
  const link = create("a", "", fullName(code));
  link.href = officialSites.get(code) ?? "";
  link.target = "_blank";
  link.rel = "noopener";
  link.setAttribute("aria-describedby", linkNote.id);
  return link;
}

function resultRow(slot: Slot, reel: Reel | undefined): HTMLElement {
  const row = create("div", `result ${slot.className}`);
  const term = create("dt");
  term.append(slotIcon(slot), slot.label);
  const value = create("dd", "", reel === undefined ? "？" : "");
  if (reel === undefined) value.ariaLabel = "未定";
  else value.append(officialLink(winnerOf(reel)));
  row.append(term, value);
  return row;
}

function videoTitle(): string {
  // リンクからは元のモードが分からないため，再生した回には再生であることだけを書く．
  if (replay !== null) return `${document.title}（再生）`;
  return mode === "fixed" ? document.title : `${document.title}（ランダム）`;
}

function shareOffer(pair: ReelPair): ShareOffer {
  const codes = [pair.home, pair.workplace].map(winnerOf).join("-");
  return {
    scene: {
      headline: movingHeadline(startDate()),
      panels: [
        { slot: HOME, reel: pair.home },
        { slot: WORKPLACE, reel: pair.workplace },
      ],
      caption: {
        left: videoTitle(),
        right: (location.host + location.pathname).replace(/\/$/, ""),
      },
    },
    fileName: `next-town-roulette-${codes}.mp4`,
    post: {
      text: postText(
        startDate(),
        fullName(winnerOf(pair.home)),
        fullName(winnerOf(pair.workplace)),
      ),
      url: location.origin + location.pathname + encodeReplay({ ...pair, startDate: startDate() }),
    },
  };
}

function renderAreas(nothingSelected: boolean): void {
  areaControls.disabled = spinning;
  areas.hidden = replay !== null;
  areaCount.textContent = nothingSelected
    ? "1 件以上選ぶと回せます"
    : `${selected.size.toLocaleString("ja-JP")} 件を選択中`;
  areaCount.classList.toggle("is-empty", nothingSelected);
}

function render(): void {
  const nothingSelected = replay === null && selected.size === 0;
  renderAreas(nothingSelected);
  picks.hidden = !showsFixed();
  pickControls.disabled = spinning;
  modeField.disabled = spinning;
  modeField.hidden = replay !== null;
  replayNote.hidden = replay === null;
  leaveReplayButton.disabled = spinning;
  headline.textContent = movingHeadline(startDate());
  lead.textContent = `${headline.textContent}を，ルーレットで発表します．`;
  startDateField.hidden = replay !== null;
  startDateField.disabled = spinning;
  spinButton.disabled = nothingSelected;
  // 回転中は disabled にしない．キーボードのフォーカスが失われるためである．
  spinButton.ariaDisabled = spinning ? "true" : null;
  spinButton.textContent = buttonLabel();
  skipButton.hidden = !spinning;
  results.replaceChildren(resultRow(HOME, drawn?.home), resultRow(WORKPLACE, drawn?.workplace));
  linkNote.hidden = drawn === null;
}

function returnToTitle(): void {
  drawn = null;
  sharePanel.update(null);
  status.textContent = "";
  for (const unit of units) unit.showTitle();
  render();
}

function drawPair(): ReelPair {
  const fixed = mode === "fixed";
  const pool = [...selected];
  const draw = (ending: Ending): Reel => buildReel(pool, ending, cryptoRandom);
  return {
    home: draw(fixed ? homePicker.ending() : []),
    workplace: draw(fixed ? workplacePicker.ending() : []),
  };
}

async function spin(): Promise<void> {
  returnToTitle();
  const pair = replay ?? drawPair();
  spinning = true;
  // 開いたままにしない．見ている人に，回す前から答えが見えるためである．
  picks.open = false;
  render();
  await Promise.all([homeUnit.spin(pair.home), workplaceUnit.spin(pair.workplace)]);
  spinning = false;
  if (document.activeElement === skipButton) spinButton.focus();
  drawn = pair;
  sharePanel.update(shareOffer(pair));
  status.textContent = resultSentence(pair);
  render();
}

spinButton.addEventListener("click", () => {
  if (!spinning) void spin();
});
skipButton.addEventListener("click", () => {
  for (const unit of units) unit.skip();
});
startDateInput.addEventListener("input", () => {
  // 結果は消さない．回したあとで日付を直し，そのまま共有できるようにするためである．
  if (drawn !== null) sharePanel.update(shareOffer(drawn));
  render();
});
byId("select-all", HTMLButtonElement).addEventListener("click", () => {
  select(new Set(allCodes));
});
byId("select-none", HTMLButtonElement).addEventListener("click", () => {
  select(new Set());
});
modeField.addEventListener("change", (event) => {
  if (!(event.target instanceof HTMLInputElement)) return;
  mode = event.target.value === "fixed" ? "fixed" : "random";
  returnToTitle();
});

leaveReplayButton.addEventListener("click", () => {
  replay = null;
  // 再読み込みしたときに，やめた再生へ戻さない．
  history.replaceState(null, "", location.pathname + location.search);
  returnToTitle();
  spinButton.focus();
});
// 同じタブで別の再生リンクを開くと，ハッシュだけが変わりページは読み込み直されない．
addEventListener("hashchange", () => {
  if (hasReplay(location.hash)) location.reload();
});

byId("replay-error", HTMLElement).hidden = replay !== null || !hasReplay(location.hash);
select(selected);
returnToTitle();
