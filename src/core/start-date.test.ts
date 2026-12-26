import { describe, expect, it } from "vitest";
import { isStartDate, movingHeadline } from "./start-date";

describe("isStartDate", () => {
  it("暦にある日付だけを受け付ける", () => {
    expect(isStartDate("2027-02-01")).toBe(true);
    expect(isStartDate("2028-02-29")).toBe(true);
    for (const value of ["", "2027-02-30", "2027-13-01", "2027-2-1", "2027/02/01"]) {
      expect(isStartDate(value)).toBe(false);
    }
  });
});

describe("movingHeadline", () => {
  it("日付があれば，いつからかを添える", () => {
    expect(movingHeadline("2027-04-01")).toBe("2027 年 4 月 1 日からの移住先と勤務地");
    expect(movingHeadline("")).toBe("次の移住先と勤務地");
  });
});
