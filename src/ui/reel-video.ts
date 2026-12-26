import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } from "mediabunny";
import { TOTAL_MS } from "../core/motion";
import type { Municipality } from "../core/municipality";
import type { Caption, Clip } from "./reel-painter";
import { ReelPainter, VIDEO_HEIGHT, VIDEO_WIDTH } from "./reel-painter";
import { FRAME_RATE, VIDEO_TYPE } from "./video-support";

const BITRATE = 4_000_000;
/** 大きくなってすぐには終えない．結果を読む間を置くためである． */
const ENDING_SECONDS = 1.5;
const FRAMES_PER_CLIP = Math.ceil((TOTAL_MS / 1000 + ENDING_SECONDS) * FRAME_RATE);

export interface VideoRequest {
  readonly clips: readonly Clip[];
  readonly caption: Caption;
  readonly lookup: ReadonlyMap<string, Municipality>;
  readonly fileName: string;
  readonly signal: AbortSignal;
  readonly onProgress: (ratio: number) => void;
}

/** 画面の録画ではなく 1 コマずつ描く．録画では回した時間と同じだけ待たせ，コマ落ちも残るためである． */
export async function makeVideo(request: VideoRequest): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = VIDEO_WIDTH;
  canvas.height = VIDEO_HEIGHT;
  const context = canvas.getContext("2d", { alpha: false });
  if (context === null) throw new Error("動画を描く領域を用意できません");
  const fontFamily = getComputedStyle(document.body).fontFamily;
  const painter = new ReelPainter(context, request.lookup, fontFamily, request.caption);
  const source = new CanvasSource(canvas, {
    codec: "avc",
    quality: new Quality({ bitrate: BITRATE }),
  });
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  output.addVideoTrack(source, { frameRate: FRAME_RATE });
  try {
    await output.start();
    const total = request.clips.length * FRAMES_PER_CLIP;
    for (let frame = 0; frame < total; frame += 1) {
      request.signal.throwIfAborted();
      const clip = request.clips[Math.floor(frame / FRAMES_PER_CLIP)];
      if (clip === undefined) break;
      painter.paint(clip, ((frame % FRAMES_PER_CLIP) / FRAME_RATE) * 1000);
      await source.add(frame / FRAME_RATE, 1 / FRAME_RATE);
      request.onProgress((frame + 1) / total);
    }
    await output.finalize();
  } catch (error) {
    await output.cancel();
    throw error;
  }
  if (target.buffer === null) throw new Error("動画を書き出せませんでした");
  return new File([target.buffer], request.fileName, { type: VIDEO_TYPE });
}
