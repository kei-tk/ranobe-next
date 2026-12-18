import type { Locator, Page } from "@playwright/test";

// 今の URL のパスとクエリ (ホスト名を除いて比べるため)
export function here(page: Page) {
  const url = new URL(page.url());
  return `${url.pathname}${url.search}`;
}

// 作品へのリンク (カードは書影と題名の両方がリンクなので、最初の 1 つ)。画面の一部だけから探すこともできる
export function seriesLink(scope: Page | Locator, title: string) {
  return scope.getByRole("link", { name: title }).first();
}

// Tab で次の部品に進む。macOS の Safari (WebKit) は、ふつうの Tab ではリンクに止まらず、Option + Tab で止まる
export async function pressTab(page: Page) {
  const safariOnMac = process.platform === "darwin" && page.context().browser()?.browserType().name() === "webkit";
  await page.keyboard.press(safariOnMac ? "Alt+Tab" : "Tab");
}

// Tab で次のリンクに進む。Firefox は横や縦にスクロールする枠そのものにも Tab で止まるので、そのときはもう1回押す
export async function tabToLink(page: Page) {
  await pressTab(page);
  if (!(await page.evaluate(() => document.activeElement instanceof HTMLAnchorElement))) await pressTab(page);
}

// ふだんは見えないスキップリンクを、キーボードと同じくフォーカスして Enter で押す
export async function skip(page: Page, name: string) {
  const link = page.getByRole("link", { name, exact: true }).first();
  await link.focus();
  await link.press("Enter");
}
