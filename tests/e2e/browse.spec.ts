import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

import { SERIES, VISIBLE_BY_NEWEST } from "../support/seed";
import { here, pressTab, seriesLink } from "./support/page";

// 未ログインの人が、作品を探して詳細を見る流れ

// 絞り込みのチップ (「ファンタジー5」のように、タグの名前と件数が並ぶリンク)
// 選んでいるチップは名前の最後に「選択中」が付く
const chip = (page: Page, tag: string) => page.getByRole("link", { name: new RegExp(`^${tag}\\s*\\d+(\\s*選択中)?$`) });

test("ホームの新作・新刊から作品を開くと、詳細ページが出る", async ({ page }) => {
  await page.goto("/");

  await seriesLink(page, SERIES.swordKingdom.title).click();

  await expect(page.getByRole("heading", { level: 1, name: SERIES.swordKingdom.title })).toBeVisible();
});

test("ヘッダーの検索欄に入力すると、さがす画面に移って結果が出る", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("searchbox", { name: "タイトル・著者名・タグで検索" }).fill("魔法");

  await expect(page.getByRole("heading", { level: 1, name: "「魔法」の検索結果" })).toBeVisible();
  await expect(page.getByText("3件", { exact: true })).toBeVisible();
  await expect(seriesLink(page, SERIES.starFall.title)).toBeVisible();
  await expect(seriesLink(page, SERIES.academyDropout.title)).toBeVisible();
  await expect(seriesLink(page, SERIES.wanderingWitch.title)).toBeVisible();
});

test("タグを押すと絞り込まれ、もう一度押すと外れる", async ({ page }) => {
  await page.goto("/search");
  await expect(page.getByText("8件", { exact: true })).toBeVisible();

  await test.step("ファンタジーを押すと 5 件に絞られる", async () => {
    await chip(page, "ファンタジー").click();
    await expect(page.getByRole("heading", { level: 1, name: "タグで絞り込み" })).toBeVisible();
    await expect(page.getByText("5件", { exact: true })).toBeVisible();
  });

  await test.step("もう一度押すと、すべての作品に戻る", async () => {
    await chip(page, "ファンタジー").click();
    await expect(page.getByRole("heading", { level: 1, name: "すべてのシリーズ" })).toBeVisible();
    await expect(page.getByText("8件", { exact: true })).toBeVisible();
  });
});

// 長い並び (タグ・作品) は、枠に広げたリンクで Tab 1回で飛ばす。Enter で中に入り、Esc で枠に戻る
const group = (page: Page, label: string) => page.getByRole("link", { name: `${label}。Enter で中に入る`, exact: true });

// ヘッダーの最後の部品 (未ログインならログイン) から、本文に向けて Tab を押し始める
async function fromHeader(page: Page) {
  await page.getByRole("banner").getByRole("link", { name: "ログイン" }).focus();
}

// Tab で止まった枠と、枠の上に出る案内が、固定のヘッダーの下に見えていること
async function expectBelowHeader(page: Page, label: string) {
  const header = await page.getByRole("banner").boundingBox();
  const bottom = header!.y + header!.height;
  const box = await group(page, label).boundingBox();
  const hint = await page.getByText(`${label}: Enter で中に入る`).boundingBox();
  expect(hint!.y).toBeGreaterThanOrEqual(bottom);
  expect(box!.y).toBeGreaterThanOrEqual(bottom);
  expect(box!.y).toBeLessThan(page.viewportSize()!.height);
}

test.describe("さがす画面の、Tab 1回で飛ばす枠", () => {
  const results = (page: Page) => page.getByRole("region", { name: "検索結果" });
  const firstControl = (page: Page) => page.getByRole("link", { name: "すべて含む（AND）" });

  test("ヘッダーの次から、タグの3つの行に1回ずつ止まり、次の Tab で AND の条件に進む", async ({ page }) => {
    await page.goto("/search");
    await expect(page.getByText("8件", { exact: true })).toBeVisible();
    await fromHeader(page);

    for (const label of ["ジャンルのタグ", "雰囲気のタグ", "サブジャンルのタグ"]) {
      await pressTab(page);
      await expect(group(page, label)).toBeFocused();
    }
    await pressTab(page);
    await expect(firstControl(page)).toBeFocused();
  });

  test("サブジャンルの枠で Enter を押すと中のタグに入り、Esc で枠に戻る", async ({ page }) => {
    await page.goto("/search");
    const box = page.getByRole("region", { name: "サブジャンルのタグ一覧" });
    await expect(box.getByRole("link")).not.toHaveCount(0);
    await group(page, "サブジャンルのタグ").focus();

    await page.keyboard.press("Enter");
    await expect(box).toBeFocused();
    await pressTab(page);
    await expect(box.getByRole("link").first()).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(group(page, "サブジャンルのタグ")).toBeFocused();
    await pressTab(page);
    await expect(firstControl(page)).toBeFocused();
  });

  test("検索結果の枠で Enter を押すと最初の作品に入り、Esc で枠に戻る", async ({ page }) => {
    await page.goto("/search");
    await expect(page.getByText("8件", { exact: true })).toBeVisible();
    await group(page, "検索結果").focus();

    await page.keyboard.press("Enter");
    await expect(seriesLink(results(page), VISIBLE_BY_NEWEST[0])).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(group(page, "検索結果")).toBeFocused();
    expect(here(page)).toBe("/search");
  });

  test("検索結果が 0 件のときは、Enter で「条件をリセット」に入る", async ({ page }) => {
    await page.goto(`/search?q=${encodeURIComponent("どの作品にも無い語")}`);
    await expect(page.getByText("該当するシリーズが見つかりませんでした")).toBeVisible();
    await group(page, "検索結果").focus();

    await page.keyboard.press("Enter");

    // 同じ名前のリンクが条件の行にもあるので、検索結果の中のものに絞る
    await expect(results(page).getByRole("link", { name: "条件をリセット" })).toBeFocused();
  });

  test.describe("スマートフォンの幅", () => {
    // 幅 320 ではヘッダーが 3 段に折り返し、最も高くなる
    test.use({ viewport: { width: 320, height: 640 } });

    test("Tab で止まった検索結果の枠が、固定のヘッダーに隠れない", async ({ page }) => {
      await page.goto("/search");
      await expect(page.getByText("8件", { exact: true })).toBeVisible();
      await firstControl(page).focus();

      // 条件の行の部品を順に進み、検索結果の枠まで行く
      for (let i = 0; i < 12 && !(await group(page, "検索結果").evaluate((el) => el === document.activeElement)); i++) {
        await pressTab(page);
      }
      await expect(group(page, "検索結果")).toBeFocused();
      await expectBelowHeader(page, "検索結果");
    });
  });
});

test.describe("ホームの、Tab 1回で飛ばす枠", () => {
  // 枠の中の作品 (枠のリンクと同じ箱に入っている)
  const works = (page: Page, label: string) => group(page, label).locator("xpath=..").locator('a[href^="/series/"]');
  const calendarWorks = (page: Page) => works(page, "新刊カレンダー");

  test("ヘッダーの次から、新作・新刊とカレンダーの枠に1回ずつ止まる", async ({ page }) => {
    await page.goto("/");
    await expect(calendarWorks(page).first()).toBeVisible();
    await fromHeader(page);

    // 未ログインでは、先にログインの案内のボタンがある
    await pressTab(page);
    await expect(page.getByRole("main").getByRole("link", { name: "ログイン" })).toBeFocused();
    await pressTab(page);
    await expect(group(page, "新作・新刊")).toBeFocused();
    await pressTab(page);
    await expect(group(page, "新刊カレンダー")).toBeFocused();
  });

  test("新作・新刊の枠で Enter を押すと最初の作品に入り、Esc で枠に戻る", async ({ page }) => {
    await page.goto("/");
    await expect(works(page, "新作・新刊").first()).toBeVisible();
    await group(page, "新作・新刊").focus();

    // 並びは表示のたびに変わるので、作品名ではなく、枠の中の最初の作品かどうかで見る
    await page.keyboard.press("Enter");
    await expect(works(page, "新作・新刊").first()).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(group(page, "新作・新刊")).toBeFocused();
    expect(here(page)).toBe("/");
  });

  test("カレンダーの枠で Enter を押すと最初の作品に入り、Tab で次の作品に進み、Esc で枠に戻る", async ({ page }) => {
    await page.goto("/");
    await expect(calendarWorks(page).nth(1)).toBeVisible();
    await group(page, "新刊カレンダー").focus();

    await page.keyboard.press("Enter");
    await expect(calendarWorks(page).first()).toBeFocused();
    await pressTab(page);
    await expect(calendarWorks(page).nth(1)).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(group(page, "新刊カレンダー")).toBeFocused();
  });

  test.describe("スマートフォンの幅", () => {
    test.use({ viewport: { width: 320, height: 640 } });

    test("Tab で止まった新作・新刊とカレンダーの枠が、固定のヘッダーに隠れない", async ({ page }) => {
      await page.goto("/");
      await expect(calendarWorks(page).first()).toBeVisible();
      await page.getByRole("main").getByRole("link", { name: "ログイン" }).focus();

      for (const label of ["新作・新刊", "新刊カレンダー"]) {
        await pressTab(page);
        await expect(group(page, label)).toBeFocused();
        await expectBelowHeader(page, label);
      }
    });
  });
});

test("作品の詳細で、特装版のある巻に「特装版あり」を出す", async ({ page }) => {
  await page.goto(`/series/${SERIES.starFall.id}`);

  await expect(page.getByText("特装版あり")).toHaveCount(1);
});

test("作品の詳細に、似ているシリーズを出す", async ({ page }) => {
  await page.goto(`/series/${SERIES.starFall.id}`);

  await expect(page.getByRole("heading", { name: "似ているシリーズ" })).toBeVisible();
  await expect(seriesLink(page, SERIES.dragonApothecary.title)).toBeVisible();
  await expect(seriesLink(page, SERIES.swordKingdom.title)).toBeVisible();
  await expect(seriesLink(page, SERIES.wanderingWitch.title)).toBeVisible();
});

test("存在しない作品を開くと、見つからない画面を出す", async ({ page }) => {
  await page.goto(`/series/${randomUUID()}`);

  await expect(page.getByText("This page could not be found.")).toBeVisible();
});

test("未ログインでマイページを開くと、戻り先を付けてログイン画面に移る", async ({ page }) => {
  await page.goto("/account");

  await expect.poll(() => here(page)).toBe(`/auth?next=${encodeURIComponent("/account")}`);
});
