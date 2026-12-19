import { expect, type Page, test } from "@playwright/test";

import { SERIES } from "../support/seed";
import { here, pressTab, seriesLink } from "./support/page";
import { createTestUser, deleteTestUsers, expectLoggedIn, logIn, newAccount } from "./support/users";

// ログインして、お気に入りを記録する流れ

// マイページの「お気に入り」「読了」の枠
const accountSection = (page: Page, title: string) =>
  page.locator("section").filter({ has: page.getByRole("heading", { name: title }) });

test.afterEach(async () => {
  await deleteTestUsers();
});

test("新規登録して、お気に入りに追加した作品がマイページとおすすめに出る", async ({ page }) => {
  const account = newAccount("星読み");

  await test.step("新規登録すると、ログインした状態でホームに戻る", async () => {
    await page.goto("/auth");
    await page.getByRole("tab", { name: "新規登録" }).click();
    await page.getByLabel("表示名").fill(account.displayName);
    await page.getByLabel("メールアドレス").fill(account.email);
    await page.getByLabel("パスワード").fill(account.password);
    await page.getByRole("button", { name: "登録する" }).click();
    await expectLoggedIn(page, account);
  });

  await test.step("作品の詳細ページで、お気に入りに追加する", async () => {
    await page.goto(`/series/${SERIES.starFall.id}`);
    await page.getByRole("button", { name: "お気に入りに追加" }).click();
    // 保存が終わるまでボタンは押せない。押せるようになったら保存済み
    await expect(page.getByRole("button", { name: "お気に入り済み" })).toBeEnabled();
  });

  await test.step("マイページのお気に入りに出る", async () => {
    await page.goto("/account");
    await expect(page.getByRole("heading", { level: 1, name: "星読み さんのマイページ" })).toBeVisible();
    await expect(seriesLink(page, SERIES.starFall.title)).toBeVisible();
  });

  await test.step("ホームのあなたへのおすすめに、理由を付けて出る", async () => {
    await page.goto("/");
    await expect(page.getByText(`『${SERIES.starFall.title}』と同じ著者`)).toBeVisible();
  });

  await test.step("おすすめの作品を Tab 1回で飛ばして、新作・新刊へ進める", async () => {
    await page.getByRole("banner").getByRole("button", { name: "ログアウト" }).focus();
    await pressTab(page);
    await expect(page.getByRole("link", { name: "あなたへのおすすめ。Enter で中に入る" })).toBeFocused();
    await pressTab(page);
    await expect(page.getByRole("link", { name: "新作・新刊。Enter で中に入る" })).toBeFocused();
  });
});

test("「読み終わった」を押した作品が、マイページの読了に出る", async ({ page }) => {
  const user = await createTestUser();
  await page.goto("/auth");
  await logIn(page, user);
  await expectLoggedIn(page, user);

  await test.step("作品の詳細ページで「読み終わった」を押す", async () => {
    await page.goto(`/series/${SERIES.starFall.id}`);
    await page.getByRole("button", { name: "読み終わった" }).click();
    await expect(page.getByRole("button", { name: "読了済み" })).toBeEnabled();
  });

  await test.step("マイページの読了にだけ出る", async () => {
    await page.goto("/account");
    await expect(seriesLink(accountSection(page, "読了"), SERIES.starFall.title)).toBeVisible();
    await expect(accountSection(page, "お気に入り")).toContainText("0作品");
  });
});

test("未ログインでお気に入りを押すと、ログインのあと作品のページに戻る", async ({ page }) => {
  const user = await createTestUser();
  const seriesPath = `/series/${SERIES.starFall.id}`;
  await page.goto(seriesPath);

  await test.step("ログイン画面に移る", async () => {
    await page.getByRole("button", { name: "お気に入りに追加" }).click();
    await expect.poll(() => here(page)).toBe(`/auth?next=${encodeURIComponent(seriesPath)}`);
  });

  await test.step("ログインすると、作品のページに戻る", async () => {
    await logIn(page, user);
    await expectLoggedIn(page, user);
    await expect.poll(() => here(page)).toBe(seriesPath);
  });
});

test("パスワードが違うと、ログインできずにエラーを出す", async ({ page }) => {
  const user = await createTestUser();
  await page.goto("/auth");

  await logIn(page, { ...user, password: "wrong-password" });

  // Next.js の画面の移動を伝える要素 (__next-route-announcer__) も alert なので、本文の中だけを見る
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("メールアドレスかパスワードが正しくありません");
});

test("ログアウトすると、ヘッダーがログインの案内に戻る", async ({ page }) => {
  const user = await createTestUser();
  await page.goto("/auth");
  await logIn(page, user);
  await expectLoggedIn(page, user);

  await page.getByRole("button", { name: "ログアウト" }).click();

  await expect(page.getByRole("banner").getByRole("link", { name: "ログイン" })).toBeVisible();
});
