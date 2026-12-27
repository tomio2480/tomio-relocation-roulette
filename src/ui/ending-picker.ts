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

/** 1,747 件を 1 つのプルダウンには並べない．スマートフォンで探しきれないためである． */
class PlacePicker {
  readonly element = create("div", "pick-row");
  readonly #records: readonly PrefectureRecord[];
  readonly #prefecture = create("select");
  readonly #municipality = create("select");

  constructor(name: string, position: string, records: readonly PrefectureRecord[]) {
    this.#records = records;
    this.#prefecture.ariaLabel = `${name}の${position}の都道府県`;
    this.#municipality.ariaLabel = `${name}の${position}の市区町村`;
    this.#prefecture.append(
      option("", "ランダム"),
      ...records.map((record) => option(record.name, record.name)),
    );
    this.#prefecture.addEventListener("change", () => {
      this.#listMunicipalities();
    });
    this.#listMunicipalities();
    this.element.append(
      create("span", "pick-position", position),
      this.#prefecture,
      this.#municipality,
    );
  }

  /** 出してよい市区町村．指定がなければ undefined とし，全国から選ばせる． */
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
    this.#municipality.replaceChildren(
      option("", record === undefined ? "ランダム" : "この中からランダム"),
      ...groups,
    );
  }
}

/** 1 台分の，結果とその手前に流れる名前の指定． */
export class EndingPicker {
  readonly element: HTMLElement;
  readonly #places: readonly PlacePicker[];

  constructor(slot: Slot, records: readonly PrefectureRecord[]) {
    this.#places = POSITIONS.map((position) => new PlacePicker(slot.label, position, records));
    const legend = create("legend");
    legend.append(slotIcon(slot), slot.label);
    this.element = create("fieldset", `pick ${slot.className}`);
    this.element.append(legend, ...this.#places.map((place) => place.element));
  }

  ending(): Ending {
    return this.#places.map((place) => place.candidates());
  }
}
