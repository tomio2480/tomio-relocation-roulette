/** SNS への投稿文．再生リンクは，このあとに空白を挟んで続ける． */
export function postText(startDate: string, home: string, workplace: string): string {
  const since = startDate === "" ? "" : `${startDate} 以降の`;
  return `${since}わたしの居住地は${home}！勤務地は${workplace}になりました！がんばって通うぞ～✌😇✌ #どこに住みどこへ出勤するか決めてあげます`;
}
