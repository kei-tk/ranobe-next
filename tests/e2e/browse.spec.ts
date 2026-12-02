import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

import { SERIES } from "../support/seed";
import { here, seriesLink } from "./support/page";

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
