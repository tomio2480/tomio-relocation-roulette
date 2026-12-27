import { describe, expect, it } from "vitest";
import { postText } from "./post";

describe("postText", () => {
  it("日付，居住地，勤務地を決まった文に入れる", () => {
    expect(postText("2027-02-01", "沖縄県与那国町", "東京都小笠原村")).toBe(
      "2027-02-01 以降のわたしの居住地は沖縄県与那国町！勤務地は東京都小笠原村になりました！がんばって通うぞ～✌😇✌ #居住地勤務地ルーレット",
    );
  });

  it("日付がなければ，いつからかには触れない", () => {
    expect(postText("", "沖縄県与那国町", "東京都小笠原村")).toMatch(
      /^わたしの居住地は沖縄県与那国町！/,
    );
  });
});
