import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

import { SERIES, VISIBLE_BY_NEWEST } from "../support/seed";
import { here, pressTab, seriesLink, skip, tabToLink } from "./support/page";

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

test.describe("さがす画面のスキップリンク", () => {
  const results = (page: Page) => page.getByRole("region", { name: "検索結果" });
  const controls = (page: Page) => page.getByRole("group", { name: "検索条件の切り替え" });
  const firstControl = (page: Page) => page.getByRole("link", { name: "すべて含む（AND）" });

  test("「検索結果へ移動」を押すと、次の Tab で最初の作品に進む", async ({ page }) => {
    await page.goto("/search");
    await expect(page.getByText("8件", { exact: true })).toBeVisible();

    await skip(page, "検索結果へ移動");
    await expect(results(page)).toBeFocused();

    await pressTab(page);
    await expect(seriesLink(results(page), VISIBLE_BY_NEWEST[0])).toBeFocused();
    expect(here(page)).toBe("/search");
  });

  test("「検索条件へ移動」を押すと、次の Tab で AND の条件に進む", async ({ page }) => {
    await page.goto("/search");

    await skip(page, "検索条件へ移動");
    await expect(controls(page)).toBeFocused();

    await pressTab(page);
    await expect(firstControl(page)).toBeFocused();
  });

  test("「サブジャンルを飛ばす」を押すと、タグを通らずに AND の条件に進む", async ({ page }) => {
    await page.goto("/search");
    // 飛ばす相手のタグがあることを先に確かめる (無ければ、飛ばさなくても次に進めてしまう)
    const tags = page.getByRole("region", { name: "サブジャンルのタグ一覧" }).getByRole("link");
    await expect(tags).not.toHaveCount(0);

    await skip(page, "サブジャンルを飛ばす");
    await expect(controls(page)).toBeFocused();

    await pressTab(page);
    await expect(firstControl(page)).toBeFocused();
  });

  test("検索結果が 0 件のときは、次の Tab で「条件をリセット」に進む", async ({ page }) => {
    await page.goto(`/search?q=${encodeURIComponent("どの作品にも無い語")}`);
    await expect(page.getByText("該当するシリーズが見つかりませんでした")).toBeVisible();

    await skip(page, "検索結果へ移動");
    await pressTab(page);

    // 同じ名前のリンクが条件の行にもあるので、検索結果の中のものに絞る
    await expect(results(page).getByRole("link", { name: "条件をリセット" })).toBeFocused();
  });

  test.describe("スマートフォンの幅", () => {
    // 幅 320 ではヘッダーが 3 段に折り返し、最も高くなる
    test.use({ viewport: { width: 320, height: 640 } });

    for (const [name, target] of [
      ["検索結果へ移動", results],
      ["検索条件へ移動", controls],
    ] as const) {
      test(`「${name}」の移動先が、固定のヘッダーに隠れない`, async ({ page }) => {
        await page.goto("/search");
        await expect(page.getByText("8件", { exact: true })).toBeVisible();

        await skip(page, name);
        await expect(target(page)).toBeFocused();

        const header = await page.getByRole("banner").boundingBox();
        const box = await target(page).boundingBox();
        expect(box!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
        // 画面の下に残ったままでも上の条件は満たすので、画面の上半分まで来ていることも見る
        expect(box!.y).toBeLessThan(320);
      });
    }
  });
});

test.describe("ホームのスキップリンク", () => {
  const top = (page: Page) => page.getByRole("navigation", { name: "ページ内の移動" });
  const releases = (page: Page) => page.getByRole("region", { name: "新作・新刊", exact: true });
  const calendar = (page: Page) => page.getByRole("region", { name: "新刊カレンダー", exact: true });
  const backToTop = (page: Page) => calendar(page).getByRole("link", { name: "ページの先頭へ戻る" });
  // カレンダーの作品 (WebKit は印の無いリストを list と扱わないので、listitem ではなくリンクの名前で分ける)
  const calendarWorks = (page: Page) => calendar(page).getByRole("link").filter({ hasNotText: "ページの先頭へ戻る" });

  test("「新作・新刊へ移動」を押すと、次の Tab で新作・新刊の最初の作品に進む", async ({ page }) => {
    await page.goto("/");
    await expect(releases(page).getByRole("link").first()).toBeVisible();

    await skip(page, "新作・新刊へ移動");
    await expect(releases(page)).toBeFocused();

    // 並びは表示のたびに変わるので、作品名ではなく欄の中の最初のリンクで見る
    await tabToLink(page);
    await expect(releases(page).getByRole("link").first()).toBeFocused();
    expect(here(page)).toBe("/");
  });

  test("「新刊カレンダーへ移動」を押すと、次の Tab で「ページの先頭へ戻る」に進む", async ({ page }) => {
    await page.goto("/");

    await skip(page, "新刊カレンダーへ移動");
    await expect(calendar(page)).toBeFocused();

    await pressTab(page);
    await expect(backToTop(page).first()).toBeFocused();
  });

  test("カレンダーの表の前の「ページの先頭へ戻る」で、欄を選び直せる場所に戻る", async ({ page }) => {
    await page.goto("/");
    await skip(page, "新刊カレンダーへ移動");
    await pressTab(page);

    await page.keyboard.press("Enter");
    await expect(top(page)).toBeFocused();

    await pressTab(page);
    await expect(page.getByRole("link", { name: "新作・新刊へ移動" })).toBeFocused();
  });

  test("カレンダーの最後の作品の次の Tab で「ページの先頭へ戻る」が出て、先頭に戻れる", async ({ page }) => {
    await page.goto("/");
    const works = calendarWorks(page);
    await expect(works).not.toHaveCount(0);

    await works.last().focus();
    await pressTab(page);
    await expect(backToTop(page).last()).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(top(page)).toBeFocused();
    await pressTab(page);
    await expect(page.getByRole("link", { name: "新作・新刊へ移動" })).toBeFocused();
  });

  test.describe("スマートフォンの幅", () => {
    test.use({ viewport: { width: 320, height: 640 } });

    // [押すリンク, 飛び先]。先頭へ戻るは、カレンダーへ飛んでから押す
    for (const [name, steps, target] of [
      ["新作・新刊へ移動", ["新作・新刊へ移動"], releases],
      ["新刊カレンダーへ移動", ["新刊カレンダーへ移動"], calendar],
      ["ページの先頭へ戻る", ["新刊カレンダーへ移動", "ページの先頭へ戻る"], top],
    ] as const) {
      test(`「${name}」の移動先が、固定のヘッダーに隠れない`, async ({ page }) => {
        await page.goto("/");
        await expect(calendarWorks(page).first()).toBeVisible();

        for (const step of steps) await skip(page, step);
        await expect(target(page)).toBeFocused();

        const header = await page.getByRole("banner").boundingBox();
        const box = await target(page).boundingBox();
        expect(box!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
        expect(box!.y).toBeLessThan(320);
      });
    }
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
