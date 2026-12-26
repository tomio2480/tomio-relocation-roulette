import type { Announcement } from "./core/announcement";
import { decodeAnnouncement } from "./core/announcement";
import type { Reel } from "./core/draw";
import { buildReel, cryptoRandom, pickOne } from "./core/draw";
import type { Municipality } from "./core/municipality";
import { buildAreaTree, listMunicipalities } from "./core/municipality";
import { decodeReplay, encodeReplay, hasReplay } from "./core/replay";
import { setNode } from "./core/selection";
import { officialSites, records } from "./data/records";
import { AreaTree } from "./ui/area-tree";
import { byId, create } from "./ui/dom";
import { Drum } from "./ui/drum";
import type { ShareOffer } from "./ui/share-panel";
import { SharePanel } from "./ui/share-panel";

type Mode = "actual" | "random";

interface Round {
  readonly label: string;
  readonly title: string;
  readonly fixedWinner?: string;
}

interface DrawnRound {
  readonly round: Round;
  readonly reel: Reel;
  readonly winner: string;
}

const SECOND_TITLE_LINE = "DECISION CONTEST";
const RANDOM_ROUNDS: readonly Round[] = [{ label: "次の街", title: "NEXT TOWN" }];
const REPLAY_ROUNDS: readonly Round[] = [{ label: "共有された回の街", title: "NEXT TOWN" }];

function actualRounds(announcement: Announcement): readonly Round[] {
  return [
    { label: "移住先", title: "NEXT HOME", fixedWinner: announcement.home },
    { label: "勤務地", title: "NEXT WORKPLACE", fixedWinner: announcement.workplace },
  ];
}

const municipalities = listMunicipalities(records);
const allCodes = municipalities.map((item) => item.code);
const lookup = new Map<string, Municipality>(municipalities.map((item) => [item.code, item]));
const announcement = decodeAnnouncement(__ANNOUNCEMENT__);

const modeField = byId("mode", HTMLFieldSetElement);
const screen = byId("screen", HTMLElement);
const screenTitle = byId("screen-title", HTMLElement);
const spinButton = byId("spin", HTMLButtonElement);
const skipButton = byId("skip", HTMLButtonElement);
const results = byId("results", HTMLElement);
const linkNote = byId("link-note", HTMLElement);
const leaveReplayButton = byId("leave-replay", HTMLButtonElement);
const status = byId("status", HTMLElement);
const areas = byId("areas", HTMLElement);
const areaControls = byId("area-controls", HTMLFieldSetElement);
const areaCount = byId("area-count", HTMLElement);
const replayNote = byId("replay-note", HTMLElement);
const drum = new Drum(byId("drum", HTMLElement), lookup);
const sharePanel = new SharePanel(lookup);

let mode: Mode = "random";
let selected: ReadonlySet<string> = new Set(allCodes);
let drawn: readonly DrawnRound[] = [];
let replay: Reel | null = decodeReplay(location.hash, lookup);
let spinning = false;

const tree = new AreaTree(byId("area-tree", HTMLElement), buildAreaTree(records), (node, on) => {
  select(setNode(node, selected, on));
});

function currentRounds(): readonly Round[] {
  if (replay !== null) return REPLAY_ROUNDS;
  return mode === "actual" && announcement !== null ? actualRounds(announcement) : RANDOM_ROUNDS;
}

function fullName(code: string): string {
  const item = lookup.get(code);
  return item === undefined ? "" : item.prefecture + item.name;
}

function select(next: ReadonlySet<string>): void {
  selected = next;
  tree.update(next);
  render();
}

function buttonLabel(rounds: readonly Round[]): string {
  if (spinning) return "回転中";
  const next = rounds[drawn.length];
  if (replay !== null) return next === undefined ? "もう一度再生する" : "再生する";
  if (next === undefined) return "もう一度回す";
  return mode === "actual" ? `${next.label}のルーレットを回す` : "ルーレットを回す";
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

function renderResults(rounds: readonly Round[]): void {
  results.replaceChildren(
    ...rounds.map((round, index) => {
      const code = drawn[index]?.winner;
      const row = create("div", code === undefined ? "result" : "result is-drawn");
      const value = create("dd", "", code === undefined ? "？" : "");
      if (code === undefined) value.ariaLabel = "未定";
      else value.append(officialLink(code));
      row.append(create("dt", "", round.label), value);
      return row;
    }),
  );
}

function shareOffer(): ShareOffer | null {
  const last = drawn.at(-1);
  if (last === undefined) return null;
  const isActual = mode === "actual" && replay === null;
  const page = location.origin + location.pathname;
  return {
    clips: drawn.map(({ round, reel }) => ({ title: [round.title, SECOND_TITLE_LINE], reel })),
    caption: {
      left: isActual ? "とみおの次の街ルーレット" : "とみおの次の街ルーレット（ランダム）",
      right: (location.host + location.pathname).replace(/\/$/, ""),
    },
    fileName: `next-town-roulette-${last.winner}.mp4`,
    post: isActual
      ? null
      : {
          text: `とみおの次の街ルーレット（ランダムモード）で，${fullName(last.winner)}が出ました．`,
          url: page + encodeReplay(last.reel),
        },
  };
}

function renderAreas(nothingSelected: boolean): void {
  areaControls.disabled = spinning;
  areas.hidden = mode === "actual" || replay !== null;
  areaCount.textContent = nothingSelected
    ? "1 件以上選ぶと回せます"
    : `${selected.size.toLocaleString("ja-JP")} 件を選択中`;
  areaCount.classList.toggle("is-empty", nothingSelected);
}

function render(): void {
  const rounds = currentRounds();
  const nothingSelected = mode === "random" && replay === null && selected.size === 0;
  renderAreas(nothingSelected);
  modeField.disabled = spinning;
  modeField.hidden = replay !== null;
  replayNote.hidden = replay === null;
  leaveReplayButton.disabled = spinning;
  spinButton.disabled = nothingSelected;
  // 回転中は disabled にしない．キーボードのフォーカスが失われるためである．
  spinButton.ariaDisabled = spinning ? "true" : null;
  spinButton.textContent = buttonLabel(rounds);
  skipButton.hidden = !spinning;
  renderResults(rounds);
  linkNote.hidden = drawn.length === 0;
}

function returnToTitle(): void {
  drawn = [];
  sharePanel.update(null);
  status.textContent = "";
  showTitle(currentRounds()[0]);
  render();
}

function showTitle(round: Round | undefined): void {
  screen.classList.remove("is-running");
  screenTitle.textContent = `${round?.title ?? ""} ${SECOND_TITLE_LINE}`;
}

function drawReel(round: Round): Reel {
  const pool = mode === "actual" ? allCodes : [...selected];
  return buildReel(pool, round.fixedWinner ?? pickOne(pool, cryptoRandom), cryptoRandom);
}

async function spin(): Promise<void> {
  if (drawn.length === currentRounds().length) returnToTitle();
  const round = currentRounds()[drawn.length];
  if (round === undefined) return;
  showTitle(round);
  sharePanel.update(null);
  const reel = replay ?? drawReel(round);
  const winner = reel.codes[reel.stopIndex] ?? "";
  spinning = true;
  status.textContent = "";
  screen.classList.add("is-running");
  render();
  await drum.spin(reel);
  spinning = false;
  if (document.activeElement === skipButton) spinButton.focus();
  drawn = [...drawn, { round, reel, winner }];
  sharePanel.update(shareOffer());
  status.textContent = `${round.label}は，${fullName(winner)}です．`;
  render();
}

spinButton.addEventListener("click", () => {
  if (!spinning) void spin();
});
skipButton.addEventListener("click", () => {
  drum.skip();
});
byId("select-all", HTMLButtonElement).addEventListener("click", () => {
  select(new Set(allCodes));
});
byId("select-none", HTMLButtonElement).addEventListener("click", () => {
  select(new Set());
});
modeField.addEventListener("change", (event) => {
  if (!(event.target instanceof HTMLInputElement)) return;
  mode = event.target.value === "actual" ? "actual" : "random";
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
if (announcement !== null) {
  const actualRadio = modeField.querySelector<HTMLInputElement>('input[value="actual"]');
  if (actualRadio !== null) {
    actualRadio.disabled = false;
    actualRadio.checked = true;
    mode = "actual";
  }
  byId("actual-note", HTMLElement).textContent = "2/1 からの移住先と勤務地を発表します";
}
tree.update(selected);
returnToTitle();
