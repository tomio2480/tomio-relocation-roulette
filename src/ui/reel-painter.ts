import type { Reel } from "../core/draw";
import { namesOpacity, reelPosition, titleOpacity, winnerGrowth } from "../core/motion";
import type { Municipality } from "../core/municipality";
import { loserBrightness, rowPose, visibleIndexes, winnerScale } from "../core/pose";

/** H.264 の符号化は 16 の倍数でないと失敗する端末があるため，幅も高さも 16 の倍数にする． */
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 880;
/** 画面は 16:10．残りは，何の動画かを書く帯に使う． */
const SCREEN_HEIGHT = 800;

const NAME_SIZE = VIDEO_WIDTH * 0.1;
const PREFECTURE_SIZE = NAME_SIZE * 0.4;
const GAP = VIDEO_WIDTH * 0.02;
const TITLE_SIZE = VIDEO_WIDTH * 0.09;
const TITLE_MAX_WIDTH = VIDEO_WIDTH * 0.84;
const CAPTION_SIZE = 30;
const CAPTION_MARGIN = 32;

type Rgb = readonly [red: number, green: number, blue: number];

const BLUE: Rgb = [79, 195, 247];
const PINK: Rgb = [242, 184, 230];
const TEXT = "#f2f6ff";
const CAPTION_BACKGROUND = "#02060f";

export interface Clip {
  readonly title: readonly string[];
  readonly reel: Reel;
}

export interface Caption {
  readonly left: string;
  readonly right: string;
}

/** 画面の要素を写し取らずに描き直す．ブラウザには，要素をそのまま動画にする手段がないためである． */
export class ReelPainter {
  readonly #context: CanvasRenderingContext2D;
  readonly #lookup: ReadonlyMap<string, Municipality>;
  readonly #fontFamily: string;
  readonly #caption: Caption;

  constructor(
    context: CanvasRenderingContext2D,
    lookup: ReadonlyMap<string, Municipality>,
    fontFamily: string,
    caption: Caption,
  ) {
    this.#context = context;
    this.#lookup = lookup;
    this.#fontFamily = fontFamily;
    this.#caption = caption;
  }

  paint(clip: Clip, elapsedMs: number): void {
    this.#paintBackground();
    this.#paintTitle(clip.title, titleOpacity(elapsedMs));
    const position = reelPosition(elapsedMs);
    const growth = winnerGrowth(elapsedMs);
    // 当選行は最後に描く．大きくなったとき，上下の行の下に隠れるためである．
    const indexes = visibleIndexes(position).filter((index) => index !== clip.reel.stopIndex);
    for (const index of [...indexes, clip.reel.stopIndex]) {
      this.#paintRow(clip.reel, index, index - position, growth, namesOpacity(elapsedMs));
    }
    this.#paintCaption();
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
    this.#context.fillRect(0, 0, VIDEO_WIDTH, SCREEN_HEIGHT);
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
      context.fillText(line, VIDEO_WIDTH / 2, SCREEN_HEIGHT / 2 + offset);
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
    const zoom = isWinner ? winnerScale(growth, width, VIDEO_WIDTH) : 1;
    const brightness = isWinner ? 1 : loserBrightness(growth);
    const color = index % 2 === 0 ? BLUE : PINK;

    context.save();
    context.translate(VIDEO_WIDTH / 2, (SCREEN_HEIGHT * pose.topPercent) / 100);
    context.scale(pose.scaleX * zoom, pose.scaleY * zoom);
    context.globalAlpha = pose.opacity * opacity;
    // context.filter は使わない．Safari が対応していないため，暗くした色を自分で求める．
    context.fillStyle = `rgb(${color.map((value) => value * brightness).join(" ")})`;
    context.fillText(municipality.name, -width / 2 + prefectureWidth + GAP, baseline);
    this.#setFont(PREFECTURE_SIZE);
    context.fillText(municipality.prefecture, -width / 2, baseline);
    context.restore();
  }

  #paintCaption(): void {
    const context = this.#context;
    const center = (SCREEN_HEIGHT + VIDEO_HEIGHT) / 2;
    context.globalAlpha = 1;
    context.fillStyle = CAPTION_BACKGROUND;
    context.fillRect(0, SCREEN_HEIGHT, VIDEO_WIDTH, VIDEO_HEIGHT - SCREEN_HEIGHT);
    context.fillStyle = TEXT;
    context.textBaseline = "middle";
    this.#setFont(CAPTION_SIZE);
    context.textAlign = "left";
    context.fillText(this.#caption.left, CAPTION_MARGIN, center);
    context.textAlign = "right";
    context.fillText(this.#caption.right, VIDEO_WIDTH - CAPTION_MARGIN, center);
  }
}
