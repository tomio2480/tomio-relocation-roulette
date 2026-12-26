/** 実際のとみおモードの開始日．ページの案内文にも出している公開済みの日付のため，Secret にはしない． */
export const ANNOUNCED_START_DATE = "2027-02-01";

/** 「YYYY-MM-DD」の形で，暦にある日付か． */
export function isStartDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // 2 月 30 日などは 3 月へ繰り越されるため，元の文字に戻るかで確かめる．
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function formatStartDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return `${year ?? ""} 年 ${month ?? ""} 月 ${day ?? ""} 日`;
}

/** 画面と動画の見出し．日付がなければ，いつからかには触れない． */
export function movingHeadline(startDate: string): string {
  return startDate === ""
    ? "次の移住先と勤務地"
    : `${formatStartDate(startDate)}からの移住先と勤務地`;
}
