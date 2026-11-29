import type { Page } from "@playwright/test";

/**
 * Studio screens are built around "this week". Each spec pins the browser's
 * clock to its own week (far from the reader's days), so the specs never see
 * each other's data and do not depend on when they run.
 */
export async function pinToday(page: Page, date: string) {
  await page.clock.setFixedTime(new Date(`${date}T10:00:00+08:00`));
}

/** Accepts the next confirm() dialog */
export function acceptNextDialog(page: Page) {
  page.once("dialog", (d) => d.accept());
}
