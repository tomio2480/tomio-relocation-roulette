import type { Announcement } from "./core/announcement";
import { decodeAnnouncement } from "./core/announcement";
import { buildReel, cryptoRandom, pickOne } from "./core/draw";
import type { Municipality } from "./core/municipality";
import { buildAreaTree, listMunicipalities } from "./core/municipality";
import { setNode } from "./core/selection";
import { officialSites, records } from "./data/records";
import { AreaTree } from "./ui/area-tree";
import { byId, create } from "./ui/dom";
import { Drum } from "./ui/drum";

type Mode = "actual" | "random";

interface Round {
  readonly label: string;
  readonly title: string;
  readonly fixedWinner?: string;
}

const RANDOM_ROUNDS: readonly Round[] = [{ label: "次の街", title: "NEXT TOWN" }];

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
const status = byId("status", HTMLElement);
const areas = byId("areas", HTMLElement);
const areaControls = byId("area-controls", HTMLFieldSetElement);
const areaCount = byId("area-count", HTMLElement);
const drum = new Drum(byId("drum", HTMLElement), lookup);

let mode: Mode = "random";
let selected: ReadonlySet<string> = new Set(allCodes);
let drawnCodes: readonly string[] = [];
let spinning = false;

const tree = new AreaTree(byId("area-tree", HTMLElement), buildAreaTree(records), (node, on) => {
  select(setNode(node, selected, on));
});

function currentRounds(): readonly Round[] {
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
  const next = rounds[drawnCodes.length];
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
      const code = drawnCodes[index];
      const row = create("div", code === undefined ? "result" : "result is-drawn");
      const value = create("dd", "", code === undefined ? "？" : "");
      if (code === undefined) value.ariaLabel = "未定";
      else value.append(officialLink(code));
      row.append(create("dt", "", round.label), value);
      return row;
    }),
  );
}

function render(): void {
  const rounds = currentRounds();
  const nothingSelected = mode === "random" && selected.size === 0;
  modeField.disabled = spinning;
  areaControls.disabled = spinning;
  areas.hidden = mode === "actual";
  areaCount.textContent = nothingSelected
    ? "1 件以上選ぶと回せます"
    : `${selected.size.toLocaleString("ja-JP")} 件を選択中`;
  areaCount.classList.toggle("is-empty", nothingSelected);
  spinButton.disabled = nothingSelected;
  // 回転中は disabled にしない．キーボードのフォーカスが失われるためである．
  spinButton.ariaDisabled = spinning ? "true" : null;
  spinButton.textContent = buttonLabel(rounds);
  skipButton.hidden = !spinning;
  renderResults(rounds);
  linkNote.hidden = drawnCodes.length === 0;
}

function returnToTitle(): void {
  drawnCodes = [];
  status.textContent = "";
  showTitle(currentRounds()[0]);
  render();
}

function showTitle(round: Round | undefined): void {
  screen.classList.remove("is-running");
  screenTitle.textContent = `${round?.title ?? ""} DECISION CONTEST`;
}

async function spin(): Promise<void> {
  if (drawnCodes.length === currentRounds().length) returnToTitle();
  const round = currentRounds()[drawnCodes.length];
  if (round === undefined) return;
  showTitle(round);
  const pool = mode === "actual" ? allCodes : [...selected];
  const winner = round.fixedWinner ?? pickOne(pool, cryptoRandom);
  spinning = true;
  status.textContent = "";
  screen.classList.add("is-running");
  render();
  await drum.spin(buildReel(pool, winner, cryptoRandom));
  spinning = false;
  if (document.activeElement === skipButton) spinButton.focus();
  drawnCodes = [...drawnCodes, winner];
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
