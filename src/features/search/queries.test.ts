import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, cacheTag } = vi.hoisted(() => ({ rpc: vi.fn(), cacheTag: vi.fn() }));
vi.mock("next/cache", () => ({ cacheTag, cacheLife: vi.fn() }));
vi.mock("@/lib/supabase/public", () => ({ createPublicClient: () => ({ rpc }) }));

import { parseSearchState } from "./params";
import { facetCounts, searchSeries } from "./queries";

const row = (id: string, total: number) => ({ series_id: id, series_title: `作品${id}`, total });

beforeEach(() => {
  rpc.mockResolvedValue({ data: [], error: null });
});

describe("searchSeries", () => {
  it("条件を search_series の引数に直して呼ぶ (空の語・著者は null)", async () => {
    const state = parseSearchState({ genre: "恋愛", mode: "or", sort: "title" });

    await searchSeries(state, 48);

    expect(rpc).toHaveBeenCalledWith("search_series", {
      p_q: null,
      p_genres: ["恋愛"],
      p_atmospheres: [],
      p_sub_genres: [],
      p_tag_mode: "or",
      p_author: null,
      p_sort: "title",
      p_limit: 48,
      p_offset: 48,
    });
  });

  it("各行から total を外したカードと、全体の件数を返す", async () => {
    rpc.mockResolvedValue({ data: [row("a", 120), row("b", 120)], error: null });

    const result = await searchSeries(parseSearchState({ q: "魔法" }));

    expect(result).toEqual({
      cards: [
        { series_id: "a", series_title: "作品a" },
        { series_id: "b", series_title: "作品b" },
      ],
      total: 120,
    });
  });

  it("0件なら total は 0", async () => {
    const result = await searchSeries(parseSearchState({ q: "存在しない" }));

    expect(result).toEqual({ cards: [], total: 0 });
  });

  it("DB のエラーはそのまま投げる (ページのエラー表示に任せる)", async () => {
    const error = { code: "57014", message: "canceling statement due to statement timeout" };
    rpc.mockResolvedValue({ data: null, error });

    const searching = searchSeries(parseSearchState({}));

    await expect(searching).rejects.toBe(error);
  });
});

describe("facetCounts", () => {
  it("空の語・著者は null にして facet_counts を呼ぶ", async () => {
    await facetCounts("", "著者A");

    expect(rpc).toHaveBeenCalledWith("facet_counts", { p_q: null, p_author: "著者A" });
  });

  it("件数の行をそのまま返す", async () => {
    const rows = [{ category: "genre", tag: "恋愛", n: 3 }];
    rpc.mockResolvedValue({ data: rows, error: null });

    const counts = await facetCounts("魔法", "");

    expect(counts).toEqual(rows);
  });

  it("行が返らなければ空の配列にする", async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    const counts = await facetCounts("魔法", "");

    expect(counts).toEqual([]);
  });

  it("DB のエラーはそのまま投げる", async () => {
    const error = { code: "57014", message: "canceling statement due to statement timeout" };
    rpc.mockResolvedValue({ data: null, error });

    const counting = facetCounts("魔法", "");

    await expect(counting).rejects.toBe(error);
  });
});

// パイプラインがデータを更新したら /api/revalidate で "series" の印のキャッシュを捨てる。印を変えると古い結果が残り続ける
describe("キャッシュの印", () => {
  it.each([
    ["searchSeries", () => searchSeries(parseSearchState({}))],
    ["facetCounts", () => facetCounts("", "")],
  ])("%s の結果に \"series\" の印を付ける", async (_, query) => {
    await query();

    expect(cacheTag).toHaveBeenCalledWith("series");
  });
});
