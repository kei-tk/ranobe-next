import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import { cardsByIds, getRecentReleases, getSeriesDetail, getSimilarSeries } from "@/features/series/queries";

import { SERIES, titles, VISIBLE_BY_NEWEST } from "../support/seed";
import { selectWith } from "./support/sql";

// 似ている作品の基準にするカード
async function cardOf(id: string) {
  const [card] = await cardsByIds([id]);
  return card;
}

describe("作品の詳細 (getSeriesDetail)", () => {
  it("巻を巻数の順に並べ、特装版は行にせず、本編の巻に「特装版あり」を付ける", async () => {
    const detail = await getSeriesDetail(SERIES.starFall.id);

    expect(detail?.volumes.map((v) => [v.volume_number, v.hasSpecialEdition])).toEqual([
      [1, false],
      [2, true],
      [3, false],
      [4, false],
    ]);
  });

  it("キャッチコピーと、発売済みの最新刊の日付を返す", async () => {
    const detail = await getSeriesDetail(SERIES.starFall.id);

    expect(detail?.series).toMatchObject({
      tagline: "ひとつの星に、ひとつの願い",
      latest_published_date: "2025-03-10",
    });
  });

  it.each([
    ["予約だけの作品", SERIES.upcomingOnly.id],
    ["子シリーズ", SERIES.starFallShorts.id],
    ["特装版のシリーズ", SERIES.starFallSpecial.id],
    ["存在しない ID", randomUUID()],
  ])("%sは「見つからない」(null) にする", async (_, id) => {
    const detail = await getSeriesDetail(id);

    expect(detail).toBeNull();
  });
});

describe("新刊 (getRecentReleases → recent_releases)", () => {
  // 種データの発売日はすべて 2025 年以前なので、直近 30 日の新刊は 12 件に届かず、控えの一覧になる
  it("直近の新刊が少ないときは、発売済みの作品を新しい順に返す (予約だけの作品は出さない)", async () => {
    const releases = await getRecentReleases();

    expect(titles(releases)).toEqual(VISIBLE_BY_NEWEST);
  });

  // 今日から 10 日前までに 1 作品ずつ (11 作品) と、最後の 1 作品を足して、新刊の題名を取る
  function releasesWith({ lastDaysAgo }: { lastDaysAgo: number }) {
    return selectWith(
      `INSERT INTO openbd_test_series (series_title, normalized_title, author, latest_published_date)
       SELECT n || '日前の新刊', n || '日前の新刊', '新刊 著者', (now() AT TIME ZONE 'Asia/Tokyo')::date - n
         FROM unnest(array_append(ARRAY(SELECT generate_series(0, 10)), ${lastDaysAgo})) AS n`,
      "SELECT series_title FROM recent_releases()",
    );
  }
  const within10Days = Array.from({ length: 11 }, (_, n) => `${n}日前の新刊`);

  it("30 日以内の新刊が 12 件あれば、それだけを新しい順に返す", () => {
    const releases = releasesWith({ lastDaysAgo: 30 });

    expect(releases).toEqual([...within10Days, "30日前の新刊"]);
  });

  it("30 日以内の新刊が 11 件なら、それより古い作品も新しい順に続ける", () => {
    const releases = releasesWith({ lastDaysAgo: 31 });

    expect(releases).toEqual([...within10Days, "31日前の新刊", ...VISIBLE_BY_NEWEST]);
  });
});

describe("似ている作品 (getSimilarSeries → similar_series)", () => {
  it("ジャンルが 2 つ以上同じ作品を、似ている順に返す (自分と予約だけの作品は除く)", async () => {
    const base = await cardOf(SERIES.starFall.id);

    const similar = await getSimilarSeries(base);

    // 予約だけの作品 (角度 5°) は一番近いが、カードにできないので外れる。
    // 魔法学園の落ちこぼれ・100%の約束 はジャンルが 1 つしか同じでないので候補にならない
    expect(titles(similar)).toEqual([
      SERIES.dragonApothecary.title, // 10°
      SERIES.swordKingdom.title, // 20°
      SERIES.wanderingWitch.title, // 40°
    ]);
  });

  it("基準の作品のジャンルが 1 つだけなら、1 つ同じなら候補にする", async () => {
    const base = await cardOf(SERIES.spaceCook.id);

    const similar = await getSimilarSeries(base);

    expect(titles(similar)).toEqual([SERIES.dragonApothecary.title]);
  });
});

describe("ID からカードを取る (cardsByIds → cards_by_ids)", () => {
  it("渡した ID の順を保ち、カードにできない作品は飛ばす", async () => {
    const cards = await cardsByIds([
      SERIES.swordKingdom.id,
      SERIES.upcomingOnly.id,
      SERIES.starFall.id,
      SERIES.starFallShorts.id,
    ]);

    expect(titles(cards)).toEqual([SERIES.swordKingdom.title, SERIES.starFall.title]);
  });
});
