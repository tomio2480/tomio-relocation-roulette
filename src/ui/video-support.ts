import { VIDEO_HEIGHT, VIDEO_WIDTH } from "./reel-painter";

export const FRAME_RATE = 30;
export const VIDEO_TYPE = "video/mp4";
/** High プロファイル，レベル 4.0．1280 x 720 の毎秒 30 コマに足りる． */
const H264 = "avc1.640028";

/** WebM では代えない．SNS の多くが受け付けないためである． */
export async function canMakeVideo(): Promise<boolean> {
  if (typeof VideoEncoder === "undefined") return false;
  try {
    const { supported } = await VideoEncoder.isConfigSupported({
      codec: H264,
      width: VIDEO_WIDTH,
      height: VIDEO_HEIGHT,
      framerate: FRAME_RATE,
    });
    return supported === true;
  } catch {
    return false;
  }
}

/** ファイルの共有画面はパソコンのブラウザにもあるが，投稿先のアプリが少ないため，指で使う端末に限る． */
export function canShareVideo(): boolean {
  if (!matchMedia("(pointer: coarse)").matches || !("canShare" in navigator)) return false;
  return navigator.canShare({ files: [new File([""], "roulette.mp4", { type: VIDEO_TYPE })] });
}
