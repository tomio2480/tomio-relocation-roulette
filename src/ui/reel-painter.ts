import type { Reel } from "../core/draw";
import { namesOpacity, reelPosition, titleOpacity, winnerGrowth } from "../core/motion";
import type { Municipality } from "../core/municipality";
import { loserBrightness, rowPose, visibleIndexes, winnerScale } from "../core/pose";
import type { Slot } from "./slots";
import { SECOND_TITLE_LINE } from "./slots";

/** H.264 の符号化は 16 の倍数でないと失敗する端末があるため，幅も高さも 16 の倍数にする． */
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;

/** 上から，見出し，移住先か勤務地かを示す札，ドラム，何の動画かを書く帯の順に積む． */
const HEADLINE_HEIGHT = 112;
const LABEL_HEIGHT = 80;
const CAPTION_HEIGHT = 64;
const SCREEN_TOP = HEADLINE_HEIGHT + LABEL_HEIGHT;
const SCREEN_HEIGHT = VIDEO_HEIGHT - SCREEN_TOP - CAPTION_HEIGHT;
const SCREEN_GAP = 16;
const SCREEN_WIDTH = (VIDEO_WIDTH - SCREEN_GAP) / 2;

const HEADLINE_SIZE = 52;
const LABEL_SIZE = 44;
const ICON_VIEW_SIZE = 24;
const NAME_SIZE = SCREEN_WIDTH * 0.1;
const PREFECTURE_SIZE = NAME_SIZE * 0.4;
const GAP = SCREEN_WIDTH * 0.02;
const TITLE_SIZE = SCREEN_WIDTH * 0.09;
const TITLE_MAX_WIDTH = SCREEN_WIDTH * 0.84;
const CAPTION_SIZE = 28;
const CAPTION_MARGIN = 32;
const CAPTION_GAP = 32;

type Rgb = readonly [red: number, green: number, blue: number];

const BLUE: Rgb = [79, 195, 247];
const PINK: Rgb = [242, 184, 230];
const TEXT = "#f2f6ff";
const BACKGROUND = "#07142b";
const CAPTION_BACKGROUND = "#02060f";

export interface Panel {
  readonly slot: Slot;
  readonly reel: Reel;
}

export interface Caption {
  readonly left: string;
  readonly right: string;
}

/** 動画 1 本に描くもの． */
export interface Scene {
  readonly headline: string;
  readonly panels: readonly [Panel, Panel];
  readonly caption: Caption;
}

/** 画面の要素を写し取らずに描き直す．ブラウザには，要素をそのまま動画にする手段がないためである． */
export class ReelPainter {
  readonly #context: CanvasRenderingContext2D;
  readonly #lookup: ReadonlyMap<string, Municipality>;
  readonly #fontFamily: string;

  constructor(
    context: CanvasRenderingContext2D,
    lookup: ReadonlyMap<string, Municipality>,
    fontFamily: string,
  ) {
    this.#context = context;
    this.#lookup = lookup;
    this.#fontFamily = fontFamily;
  }

  paint(scene: Scene, elapsedMs: number): void {
    const context = this.#context;
    context.globalAlpha = 1;
    context.fillStyle = BACKGROUND;
    context.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
    this.#paintHeadline(scene.headline);
    scene.panels.forEach((panel, index) => {
      context.save();
      context.translate(index * (SCREEN_WIDTH + SCREEN_GAP), HEADLINE_HEIGHT);
      this.#paintLabel(panel.slot);
      context.translate(0, LABEL_HEIGHT);
      context.beginPath();
      context.rect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
      context.clip();
      this.#paintScreen(panel, elapsedMs);
      context.restore();
    });
    this.#paintCaption(scene.caption);
  }

  #paintHeadline(headline: string): void {
    const context = this.#context;
    context.fillStyle = TEXT;
    context.textAlign = "center";
    context.textBaseline = "middle";
    this.#setFont(HEADLINE_SIZE);
    context.fillText(headline, VIDEO_WIDTH / 2, HEADLINE_HEIGHT / 2);
  }

  #paintLabel(slot: Slot): void {
    const context = this.#context;
    this.#setFont(LABEL_SIZE);
    const iconSpace = LABEL_SIZE * 1.4;
    const left = (SCREEN_WIDTH - iconSpace - context.measureText(slot.label).width) / 2;
    context.fillStyle = slot.color;
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(slot.label, left + iconSpace, LABEL_HEIGHT / 2);
    context.fillRect(0, LABEL_HEIGHT - 6, SCREEN_WIDTH, 6);
    context.save();
    context.translate(left, (LABEL_HEIGHT - LABEL_SIZE) / 2);
    context.scale(LABEL_SIZE / ICON_VIEW_SIZE, LABEL_SIZE / ICON_VIEW_SIZE);
    context.fill(new Path2D(slot.icon), "evenodd");
    context.restore();
  }

  #paintScreen({ slot, reel }: Panel, elapsedMs: number): void {
    this.#paintBackground();
    this.#paintTitle([slot.title, SECOND_TITLE_LINE], titleOpacity(elapsedMs));
    const position = reelPosition(elapsedMs);
    const growth = winnerGrowth(elapsedMs);
    // 当選行は最後に描く．大きくなったとき，上下の行の下に隠れるためである．
    const indexes = visibleIndexes(position).filter((index) => index !== reel.stopIndex);
    for (const index of [...indexes, reel.stopIndex]) {
      this.#paintRow(reel, index, index - position, growth, namesOpacity(elapsedMs));
    }
  }

  #setFont(size: number): void {
    this.#context.font = `700 ${size}px ${this.#fontFamily}`;
  }

  #paintBackground(): void {
    const gradient = this.#context.createLinearGradient(0, 0, 0, SCREEN_HEIGHT);
    gradient.addColorStop(0, "#071a3d");
    gradient.addColorStop(0.5, "#14549a");
    gradient.addColorStop(1, "#071a3d");
    this.#context.globalAlpha = 1;
    this.#context.fillStyle = gradient;
    this.#context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  }

  #paintTitle(lines: readonly string[], opacity: number): void {
    const context = this.#context;
    context.globalAlpha = opacity;
    context.fillStyle = TEXT;
    context.textAlign = "center";
    context.textBaseline = "middle";
    this.#setFont(TITLE_SIZE);
    const widest = Math.max(...lines.map((line) => context.measureText(line).width));
    const size = TITLE_SIZE * Math.min(1, TITLE_MAX_WIDTH / widest);
    this.#setFont(size);
    lines.forEach((line, index) => {
      const offset = (index - (lines.length - 1) / 2) * size * 1.25;
      context.fillText(line, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + offset);
    });
  }

  #paintRow(
    reel: Reel,
    index: number,
    rowsAboveCenter: number,
    growth: number,
    opacity: number,
  ): void {
    const municipality = this.#lookup.get(reel.codes[index] ?? "");
    const pose = rowPose(rowsAboveCenter);
    if (municipality === undefined || pose.scaleY === 0) return;
    const context = this.#context;
    context.textAlign = "left";
    context.textBaseline = "alphabetic";
    this.#setFont(PREFECTURE_SIZE);
    const prefectureWidth = context.measureText(municipality.prefecture).width;
    this.#setFont(NAME_SIZE);
    const metrics = context.measureText(municipality.name);
    const width = prefectureWidth + GAP + metrics.width;
    const baseline = (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
    const isWinner = index === reel.stopIndex;
    const zoom = isWinner ? winnerScale(growth, width, SCREEN_WIDTH) : 1;
    const brightness = isWinner ? 1 : loserBrightness(growth);
    const color = index % 2 === 0 ? BLUE : PINK;

    context.save();
    context.translate(SCREEN_WIDTH / 2, (SCREEN_HEIGHT * pose.topPercent) / 100);
    context.scale(pose.scaleX * zoom, pose.scaleY * zoom);
    context.globalAlpha = pose.opacity * opacity;
    // context.filter は使わない．Safari が対応していないため，暗くした色を自分で求める．
    context.fillStyle = `rgb(${color.map((value) => value * brightness).join(" ")})`;
    context.fillText(municipality.name, -width / 2 + prefectureWidth + GAP, baseline);
    this.#setFont(PREFECTURE_SIZE);
    context.fillText(municipality.prefecture, -width / 2, baseline);
    context.restore();
  }

  #paintCaption(caption: Caption): void {
    const context = this.#context;
    const top = VIDEO_HEIGHT - CAPTION_HEIGHT;
    const center = top + CAPTION_HEIGHT / 2;
    context.globalAlpha = 1;
    context.fillStyle = CAPTION_BACKGROUND;
    context.fillRect(0, top, VIDEO_WIDTH, CAPTION_HEIGHT);
    context.fillStyle = TEXT;
    context.textBaseline = "middle";
    this.#setFont(CAPTION_SIZE);
    const width =
      context.measureText(caption.left).width + context.measureText(caption.right).width;
    const space = VIDEO_WIDTH - CAPTION_MARGIN * 2 - CAPTION_GAP;
    this.#setFont(CAPTION_SIZE * Math.min(1, space / width));
    context.textAlign = "left";
    context.fillText(caption.left, CAPTION_MARGIN, center);
    context.textAlign = "right";
    context.fillText(caption.right, VIDEO_WIDTH - CAPTION_MARGIN, center);
  }
}
