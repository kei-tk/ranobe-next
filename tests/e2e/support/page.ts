import type { Page } from "@playwright/test";

// 今の URL のパスとクエリ (ホスト名を除いて比べるため)
export function here(page: Page) {
  const url = new URL(page.url());
  return `${url.pathname}${url.search}`;
}

// 作品へのリンク (カードは書影と題名の両方がリンクなので、最初の 1 つ)
export function seriesLink(page: Page, title: string) {
  return page.getByRole("link", { name: title }).first();
}
