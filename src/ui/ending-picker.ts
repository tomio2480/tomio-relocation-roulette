import type { Ending } from "../core/draw";
import type { PrefectureRecord } from "../core/municipality";
import { create } from "./dom";
import type { Slot } from "./slots";
import { slotIcon } from "./slots";

/** 並びは Ending と同じく，結果から遡る順とする． */
const POSITIONS = ["結果", "1 つ前", "2 つ前"];

function option(value: string, label: string): HTMLOptionElement {
  const item = create("option", "", label);
  item.value = value;
  return item;
}

/** 選んであったものは，新しい候補にもあれば残す．なければ空（ランダム）へ戻す． */
function replaceOptions(select: HTMLSelectElement, options: readonly HTMLElement[]): void {
  const previous = select.value;
  select.replaceChildren(...options);
  select.value = previous;
  if (select.selectedIndex < 0) select.value = "";
}

/** 1,747 件を 1 つのプルダウンには並べない．スマートフォンで探しきれないためである． */
class PlacePicker {
  readonly element = create("div", "pick-row");
  #records: readonly PrefectureRecord[] = [];
  readonly #prefecture = create("select");
  readonly #municipality = create("select");

  constructor(name: string, position: string) {
    this.#prefecture.ariaLabel = `${name}の${position}の都道府県`;
    this.#municipality.ariaLabel = `${name}の${position}の市区町村`;
    this.#prefecture.addEventListener("change", () => {
      this.#listMunicipalities();
    });
    this.element.append(
      create("span", "pick-position", position),
      this.#prefecture,
      this.#municipality,
    );
  }

  update(records: readonly PrefectureRecord[]): void {
    this.#records = records;
    replaceOptions(this.#prefecture, [
      option("", "ランダム"),
      ...records.map((record) => option(record.name, record.name)),
    ]);
    this.#listMunicipalities();
  }

  /** 出してよい市区町村．指定がなければ undefined とし，選択中の全体から選ばせる． */
  candidates(): readonly string[] | undefined {
    if (this.#municipality.value !== "") return [this.#municipality.value];
    return this.#record()?.groups.flatMap((group) => group.items.map(([code]) => code));
  }

  #record(): PrefectureRecord | undefined {
    return this.#records.find((record) => record.name === this.#prefecture.value);
  }

  #listMunicipalities(): void {
    const record = this.#record();
    this.#municipality.disabled = record === undefined;
    const groups = (record?.groups ?? []).map((group) => {
      const element = create("optgroup");
      element.label = group.name;
      element.append(...group.items.map(([code, name]) => option(code, name)));
      return element;
    });
    replaceOptions(this.#municipality, [
      option("", record === undefined ? "ランダム" : "この中からランダム"),
      ...groups,
    ]);
  }
}

/** 1 台分の，結果とその手前に流れる名前の指定． */
export class EndingPicker {
  readonly element: HTMLElement;
  readonly #places: readonly PlacePicker[];

  constructor(slot: Slot) {
    this.#places = POSITIONS.map((position) => new PlacePicker(slot.label, position));
    const legend = create("legend");
    legend.append(slotIcon(slot), slot.label);
    this.element = create("fieldset", `pick ${slot.className}`);
    this.element.append(legend, ...this.#places.map((place) => place.element));
  }

  /** 指定できる市区町村を入れ替える． */
  update(records: readonly PrefectureRecord[]): void {
    for (const place of this.#places) place.update(records);
  }

  ending(): Ending {
    return this.#places.map((place) => place.candidates());
  }
}
