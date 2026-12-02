import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getRecommendationsForMe } from "@/features/series/queries";
import { getLibraryStatus, setFavorite, setRead } from "@/features/user/library";

import { SERIES, titles } from "../support/seed";
import { adminClient, browserOf, createTestUser, deleteTestUsers, signInAs, type TestUser } from "./support/users";

let reader: TestUser;
let other: TestUser;

beforeEach(async () => {
  reader = await createTestUser();
  other = await createTestUser();
  await signInAs(reader);
});

afterEach(async () => {
  await deleteTestUsers();
});

// RLS を通さずに、DB に残っている行を数える
async function favoriteRows(user: TestUser) {
  const { count } = await adminClient()
    .from("favorite_series")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id);
  return count;
}

describe("お気に入り・読了 (library.ts)", () => {
  it("お気に入りに追加すると、詳細ページの状態に出る", async () => {
    await setFavorite(SERIES.starFall.id, true);

    expect(await getLibraryStatus(SERIES.starFall.id)).toEqual({ loggedIn: true, favorite: true, read: false });
  });

  it("読了に追加すると、詳細ページの状態に出る", async () => {
    await setRead(SERIES.starFall.id, true);

    expect(await getLibraryStatus(SERIES.starFall.id)).toEqual({ loggedIn: true, favorite: false, read: true });
  });

  it("解除すると、未登録に戻る", async () => {
    await setFavorite(SERIES.starFall.id, true);

    await setFavorite(SERIES.starFall.id, false);

    expect(await getLibraryStatus(SERIES.starFall.id)).toEqual({ loggedIn: true, favorite: false, read: false });
  });

  it("同じ作品を 2 回追加しても、エラーにならず 1 行のまま", async () => {
    await setFavorite(SERIES.starFall.id, true);

    await setFavorite(SERIES.starFall.id, true);

    expect(await favoriteRows(reader)).toBe(1);
  });

  it("存在しない作品は、お気に入りにできない", async () => {
    const saving = setFavorite(randomUUID(), true);

    await expect(saving).rejects.toThrow("保存できませんでした");
  });
});

describe("RLS (アプリを通さず、ブラウザから直接 DB を触った場合)", () => {
  // 42501: 権限がない (RLS の条件に合わない行は書けない)
  const DENIED = "42501";

  it("他人のお気に入りは読めない", async () => {
    await setFavorite(SERIES.starFall.id, true);
    const db = await browserOf(other);

    const { data } = await db.from("favorite_series").select("user_id, series_id");

    expect(data).toEqual([]);
  });

  it("他人の user_id では、お気に入りを追加できない", async () => {
    const db = await browserOf(other);

    const { error } = await db.from("favorite_series").insert({ user_id: reader.id, series_id: SERIES.starFall.id });

    expect(error?.code).toBe(DENIED);
  });

  it("他人のお気に入りは消せない", async () => {
    await setFavorite(SERIES.starFall.id, true);
    const db = await browserOf(other);

    await db.from("favorite_series").delete().eq("user_id", reader.id);

    expect(await favoriteRows(reader)).toBe(1);
  });

  it("未ログインでは、お気に入りを追加できない", async () => {
    const db = await browserOf(null);

    const { error } = await db.from("favorite_series").insert({ user_id: reader.id, series_id: SERIES.starFall.id });

    expect(error?.code).toBe(DENIED);
  });

  it("未ログインでは、おすすめを計算できない", async () => {
    const db = await browserOf(null);

    const { error } = await db.rpc("recommend_for_me", { p_limit: 8 });

    expect(error?.code).toBe(DENIED);
  });
});

describe("あなたへのおすすめ (getRecommendationsForMe → recommend_for_me)", () => {
  it("お気に入りに近い順に返す (お気に入り自身と、予約だけの作品は除く)", async () => {
    await setFavorite(SERIES.starFall.id, true);

    const recs = await getRecommendationsForMe(8);

    // ジャンルでは絞らず、すべての作品を近い順に並べる。予約だけの作品 (5°) は一番近いがカードにできない
    expect(titles(recs ?? [])).toEqual([
      SERIES.dragonApothecary.title, // 10°
      SERIES.swordKingdom.title, // 20°
      SERIES.academyDropout.title, // 30°
      SERIES.wanderingWitch.title, // 40°
      SERIES.promise100.title, // 60°
      SERIES.detectiveClub.title, // 90°
      SERIES.spaceCook.title, // 120°
    ]);
  });

  it("お気に入りと同じ著者の作品には、そのことを理由に付ける", async () => {
    await setFavorite(SERIES.starFall.id, true);

    const recs = await getRecommendationsForMe(8);

    const sameAuthor = recs?.find((c) => c.series_id === SERIES.academyDropout.id);
    expect(sameAuthor?.reason).toBe(`『${SERIES.starFall.title}』と同じ著者`);
  });

  it("お気に入りも読了もなければ、空にする", async () => {
    const recs = await getRecommendationsForMe(8);

    expect(recs).toEqual([]);
  });

  it("ほかの人のお気に入りは使わない", async () => {
    const db = await browserOf(other);
    await db.from("favorite_series").insert({ user_id: other.id, series_id: SERIES.starFall.id });

    const recs = await getRecommendationsForMe(8);

    expect(recs).toEqual([]);
  });
});
