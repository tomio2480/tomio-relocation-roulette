import type { Municipality } from "../core/municipality";
import { byId } from "./dom";
import type { Scene } from "./reel-painter";
import { canMakeVideo, canShareVideo } from "./video-support";

export interface ShareOffer {
  readonly scene: Scene;
  readonly fileName: string;
  readonly post: { readonly text: string; readonly url: string };
}

function isNamed(error: unknown, name: string): boolean {
  return error instanceof DOMException && error.name === name;
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  // すぐには破棄しない．保存が始まる前に消えることがあるためである．
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

export class SharePanel {
  readonly #lookup: ReadonlyMap<string, Municipality>;
  readonly #root = byId("share", HTMLElement);
  readonly #postLink = byId("post-link", HTMLAnchorElement);
  readonly #copyButton = byId("copy-link", HTMLButtonElement);
  readonly #shareButton = byId("share-video", HTMLButtonElement);
  readonly #saveButton = byId("save-video", HTMLButtonElement);
  readonly #message = byId("share-message", HTMLElement);
  readonly #sharesVideo = canShareVideo();
  readonly #labels = [this.#shareButton, this.#saveButton].map(
    (button) => [button, button.textContent] as const,
  );
  #makesVideo = false;
  #offer: ShareOffer | null = null;
  #video: File | null = null;
  #making: AbortController | null = null;

  constructor(lookup: ReadonlyMap<string, Municipality>) {
    this.#lookup = lookup;
    this.#copyButton.addEventListener("click", () => void this.#copy());
    this.#shareButton.addEventListener("click", () => {
      void this.#withVideo(this.#shareButton, (file, { post }) => this.#share(file, post));
    });
    this.#saveButton.addEventListener("click", () => {
      void this.#withVideo(this.#saveButton, (file) => {
        download(file);
        this.#message.textContent = "動画を保存しました．投稿画面で添付してください．";
      });
    });
    void canMakeVideo().then((possible) => {
      this.#makesVideo = possible;
      this.#render();
    });
  }

  update(offer: ShareOffer | null): void {
    this.#making?.abort();
    this.#finish();
    this.#video = null;
    this.#offer = offer;
    this.#message.textContent = "";
    this.#render();
  }

  #finish(): void {
    this.#making = null;
    for (const [button, label] of this.#labels) {
      button.textContent = label;
      button.ariaDisabled = null;
    }
  }

  #render(): void {
    const sharesVideo = this.#makesVideo && this.#sharesVideo;
    this.#shareButton.hidden = !sharesVideo;
    this.#saveButton.hidden = !this.#makesVideo || sharesVideo;
    this.#renderPost(sharesVideo ? undefined : this.#offer?.post);
    this.#root.hidden = this.#offer === null;
  }

  #renderPost(post: ShareOffer["post"] | undefined): void {
    this.#postLink.hidden = post === undefined;
    this.#copyButton.hidden = post === undefined;
    if (post !== undefined) {
      const query = new URLSearchParams({ text: post.text, url: post.url });
      this.#postLink.href = `https://x.com/intent/post?${query.toString()}`;
    }
  }

  async #copy(): Promise<void> {
    const url = this.#offer?.post.url;
    if (url === undefined) return;
    try {
      await navigator.clipboard.writeText(url);
      this.#message.textContent = "再生リンクをコピーしました．";
    } catch {
      this.#message.textContent = "コピーできませんでした．ブラウザの設定を確かめてください．";
    }
  }

  async #withVideo(
    button: HTMLButtonElement,
    use: (file: File, offer: ShareOffer) => void | Promise<void>,
  ): Promise<void> {
    const offer = this.#offer;
    if (offer === null || this.#making !== null) return;
    const making = new AbortController();
    this.#making = making;
    // disabled にはしない．キーボードのフォーカスが失われるためである．
    button.ariaDisabled = "true";
    try {
      const file =
        this.#video ??
        (await this.#make(offer, making.signal, (percent) => {
          if (!making.signal.aborted) button.textContent = `動画を作成中 ${percent}%`;
        }));
      // 書き出しの直後に次の回が始まることもある．前の回の動画を残さない．
      if (making.signal.aborted) return;
      this.#video = file;
      await use(file, offer);
    } catch (error) {
      if (!making.signal.aborted) {
        console.error(error);
        this.#message.textContent =
          "動画を作れませんでした．時間をおいて，もう一度お試しください．";
      }
    } finally {
      // 打ち切られた後始末では戻さない．次の回の作成がもう始まっていることがある．
      if (this.#making === making) this.#finish();
    }
  }

  async #make(
    offer: ShareOffer,
    signal: AbortSignal,
    onPercent: (percent: number) => void,
  ): Promise<File> {
    this.#message.textContent = "動画を作っています．";
    onPercent(0);
    // 最初には読み込まない．共有しない人にまで，動画の部品を配ることになるためである．
    const { makeVideo } = await import("./reel-video");
    return makeVideo({
      scene: offer.scene,
      fileName: offer.fileName,
      lookup: this.#lookup,
      signal,
      onProgress: (ratio) => {
        onPercent(Math.floor(ratio * 100));
      },
    });
  }

  async #share(file: File, { text, url }: ShareOffer["post"]): Promise<void> {
    try {
      // url の欄は使わない．ファイルと一緒に渡すと，捨てる共有先があるためである．
      await navigator.share({ files: [file], text: `${text} ${url}` });
      this.#message.textContent = "";
    } catch (error) {
      if (isNamed(error, "AbortError")) {
        this.#message.textContent = "";
        return;
      }
      if (!isNamed(error, "NotAllowedError")) throw error;
      // 作成に時間がかかると，ブラウザが押した操作の続きとみなさず，共有画面を開かせない．
      this.#message.textContent = "動画ができました．もう一度押すと，共有先を選べます．";
    }
  }
}
