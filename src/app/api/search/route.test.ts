import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { searchSeries } = vi.hoisted(() => ({ searchSeries: vi.fn() }));
vi.mock("@/features/search/queries", () => ({ searchSeries }));

import { GET } from "./route";

const get = (query: string) => GET(new NextRequest(`http://localhost/api/search${query}`));

beforeEach(() => {
  searchSeries.mockResolvedValue({ cards: [], total: 0 });
});

describe("GET /api/search", () => {
  it.each([
    ["", 0],
    ["?offset=96", 96],
    ["?offset=-5", 0],
    ["?offset=abc", 0],
    ["?offset=10000", 10_000], // 境界値: 上限ちょうど
    ["?offset=10001", 10_000],
  ])("offset %o は %i として扱う", async (query, offset) => {
    await get(query);

    expect(searchSeries).toHaveBeenCalledWith(expect.any(Object), offset);
  });

  it("URL の条件を、さがす画面と同じ形で読む", async () => {
    await get(`?q=${encodeURIComponent("魔法")}&genre=${encodeURIComponent("恋愛")}&sort=title`);

    expect(searchSeries).toHaveBeenCalledWith(expect.objectContaining({ q: "魔法", genres: ["恋愛"], sort: "title" }), 0);
  });

  it("結果を JSON で返す", async () => {
    const result = { cards: [{ series_id: "a" }], total: 1 };
    searchSeries.mockResolvedValue(result);

    const res = await get("?offset=48");

    expect(await res.json()).toEqual(result);
  });
});
