import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { GET } from "@/app/api/search/route";
import { parseSearchState } from "@/features/search/params";
import { type FacetCount, facetCounts, searchSeries } from "@/features/search/queries";

import { SERIES, titles, VISIBLE_BY_NEWEST } from "../support/seed";

// 件数の一覧を「分類:タグ → 件数」の形にする (並びは問わずに比べるため)
const byTag = (counts: FacetCount[]) => Object.fromEntries(counts.map((c) => [`${c.category}:${c.tag}`, c.n]));

describe("作品の検索 (searchSeries → search_series)", () => {
  it("条件がなければ、出せる作品すべてを、発売済みの最新刊が新しい順に返す", async () => {
    const result = await searchSeries(parseSearchState({}));

    expect(titles(result.cards)).toEqual(VISIBLE_BY_NEWEST);
  });

  it("予約だけの作品・子シリーズ・特装版のシリーズは出さない", async () => {
    const result = await searchSeries(parseSearchState({}));

    expect(titles(result.cards)).toEqual(
      expect.not.arrayContaining([SERIES.upcomingOnly.title, SERIES.starFallShorts.title, SERIES.starFallSpecial.title]),
    );
  });

  it("予約の巻があっても、最新刊の日付は発売済みの巻のものを返す", async () => {
    const result = await searchSeries(parseSearchState({ q: SERIES.starFall.title }));

    expect(result.cards[0].latest_published_date).toBe("2025-03-10");
  });

  it.each([
    ["題名", "落ちこぼれ", [SERIES.academyDropout.title]],
    ["あらすじ", "願いを集める", [SERIES.starFall.title]],
    ["著者", "赤井", [SERIES.swordKingdom.title]],
    ["絵師", "白石", [SERIES.starFall.title, SERIES.academyDropout.title]],
    ["タグ", "日常の謎", [SERIES.detectiveClub.title]],
  ])("語は%sにも当たる (%s)", async (_, q, expected) => {
    const result = await searchSeries(parseSearchState({ q }));

    expect(titles(result.cards)).toEqual(expected);
  });

  it("語の % は文字として探す (「100年」を含む作品には当たらない)", async () => {
    const result = await searchSeries(parseSearchState({ q: "100%" }));

    expect(titles(result.cards)).toEqual([SERIES.promise100.title]);
  });

  it("タグを複数選ぶと、AND ではすべてを持つ作品だけを返す", async () => {
    const result = await searchSeries(parseSearchState({ genre: "ファンタジー,恋愛" }));

    expect(titles(result.cards)).toEqual([
      SERIES.swordKingdom.title,
      SERIES.starFall.title,
      SERIES.dragonApothecary.title,
      SERIES.wanderingWitch.title,
    ]);
  });

  it("タグを複数選ぶと、OR ではどれかを持つ作品を返す", async () => {
    const result = await searchSeries(parseSearchState({ genre: "ミステリー,SF", mode: "or" }));

    expect(titles(result.cards)).toEqual([
      SERIES.detectiveClub.title,
      SERIES.dragonApothecary.title,
      SERIES.spaceCook.title,
    ]);
  });

  it("ジャンルと雰囲気をまたいで絞れる", async () => {
    const result = await searchSeries(parseSearchState({ genre: "ファンタジー", atmosphere: "ほのぼの" }));

    expect(titles(result.cards)).toEqual([SERIES.starFall.title, SERIES.dragonApothecary.title]);
  });

  it.each([
    ["完全に一致すれば当たる", "青木 空", [SERIES.starFall.title, SERIES.academyDropout.title]],
    ["一部だけでは当たらない", "青木", []],
  ])("著者は%s", async (_, author, expected) => {
    const result = await searchSeries(parseSearchState({ author }));

    expect(titles(result.cards)).toEqual(expected);
  });

  it("人気順では、人気のない作品 (値なし) を最後にする", async () => {
    const result = await searchSeries(parseSearchState({ sort: "popularity" }));

    expect(titles(result.cards)).toEqual([
      SERIES.swordKingdom.title, // 90
      SERIES.starFall.title, // 80
      SERIES.dragonApothecary.title, // 70
      SERIES.academyDropout.title, // 60
      SERIES.detectiveClub.title, // 40
      SERIES.promise100.title, // 30
      SERIES.wanderingWitch.title, // 20
      SERIES.spaceCook.title, // なし
    ]);
  });

  // 並びは DB の照合順序 (ローカルも本番も en_US.UTF-8) に従う。数字 → 漢字 (文字コード順) になる
  it("題名順では、題名の照合順に並べる", async () => {
    const result = await searchSeries(parseSearchState({ sort: "title" }));

    expect(titles(result.cards)).toEqual([
      SERIES.promise100.title,
      SERIES.swordKingdom.title,
      SERIES.spaceCook.title,
      SERIES.wanderingWitch.title,
      SERIES.detectiveClub.title,
      SERIES.starFall.title,
      SERIES.dragonApothecary.title,
      SERIES.academyDropout.title,
    ]);
  });

  it("offset から続きを返し、total は全体の件数のまま", async () => {
    const result = await searchSeries(parseSearchState({}), 6);

    expect({ titles: titles(result.cards), total: result.total }).toEqual({
      titles: VISIBLE_BY_NEWEST.slice(6),
      total: 8,
    });
  });

  it("当たる作品がなければ、0件を返す", async () => {
    const result = await searchSeries(parseSearchState({ q: "どの作品にもない語" }));

    expect(result).toEqual({ cards: [], total: 0 });
  });
});

describe("タグの件数 (facetCounts → facet_counts)", () => {
  it("条件がなければ、出せる作品すべてで数える (予約だけ・子シリーズ・特装版は数えない)", async () => {
    const counts = await facetCounts("", "");

    expect(byTag(counts)).toEqual({
      "genre:ファンタジー": 5,
      "genre:恋愛": 5,
      "genre:学園": 3,
      "genre:ミステリー": 1,
      "genre:SF": 2,
      "atmosphere:ほのぼの": 4,
      "atmosphere:コメディ": 2,
      "atmosphere:シリアス": 2,
      "sub_genre:魔法学園": 2,
      "sub_genre:日常の謎": 1,
      "sub_genre:グルメ": 1,
    });
  });

  it("語で絞った作品だけで数える", async () => {
    const counts = await facetCounts("魔法", "");

    expect(byTag(counts)).toEqual({
      "genre:ファンタジー": 3,
      "genre:恋愛": 2,
      "genre:学園": 1,
      "atmosphere:ほのぼの": 1,
      "atmosphere:コメディ": 1,
      "atmosphere:シリアス": 1,
      "sub_genre:魔法学園": 2,
    });
  });

  it("著者で絞った作品だけで数える", async () => {
    const counts = await facetCounts("", "青木 空");

    expect(byTag(counts)).toEqual({
      "genre:ファンタジー": 2,
      "genre:恋愛": 1,
      "genre:学園": 1,
      "atmosphere:ほのぼの": 1,
      "atmosphere:コメディ": 1,
      "sub_genre:魔法学園": 2,
    });
  });
});

describe("GET /api/search (「さらに見る」)", () => {
  it("URL の条件と offset で検索し、続きの作品と全体の件数を JSON で返す", async () => {
    const request = new NextRequest(`http://localhost/api/search?${new URLSearchParams({ genre: "ファンタジー,恋愛", offset: "2" })}`);

    const response = await GET(request);

    const body = await response.json();
    expect({ titles: titles(body.cards), total: body.total }).toEqual({
      titles: [SERIES.dragonApothecary.title, SERIES.wanderingWitch.title],
      total: 4,
    });
  });
});
