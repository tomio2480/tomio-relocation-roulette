import type { Locator, Page } from "@playwright/test";

/** 移住先か勤務地の，出す市区町村を選ぶ欄． */
export function areasOf(page: Page, slot: "移住先" | "勤務地"): Locator {
  return page.locator("#areas").getByRole("group", { name: slot, exact: true });
}
