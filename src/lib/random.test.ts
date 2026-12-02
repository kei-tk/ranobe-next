import { describe, expect, it, vi } from "vitest";

import { pickRandom } from "./random";

describe("pickRandom", () => {
  it("元の配列を書き換えない", () => {
    const items = [1, 2, 3, 4, 5];

    pickRandom(items, 3);

    expect(items).toEqual([1, 2, 3, 4, 5]);
  });

  it("元の配列の中から、重複なく選ぶ", () => {
    const items = ["a", "b", "c", "d", "e"];

    const picked = pickRandom(items, 3);

    expect(items).toEqual(expect.arrayContaining(picked));
    expect(new Set(picked).size).toBe(3);
  });

  it.each([
    [[1, 2, 3], 2, 2],
    [[1, 2, 3], 3, 3], // ちょうど全件
    [[1, 2, 3], 10, 3], // 件数より多い
    [[1, 2, 3], 0, 0],
    [[], 5, 0],
  ])("%o から %i 件を選ぶと %i 件になる", (items, n, expected) => {
    const picked = pickRandom(items, n);

    expect(picked).toHaveLength(expected);
  });

  // 3件を並べ替える乱数の出方は 3 × 2 = 6 通りあり、並びも 6 通りある。
  // 出方ごとに違う並びになる (1対1に対応する) ので、どの並びも同じ確率で出る = かたよりがない。
  // 確率を何千回も試して確かめる代わりに、乱数を固定して全通りを書き出す (いつ流しても同じ結果になる)
  it.each([
    [0.1, 0.1, "bca"],
    [0.1, 0.9, "cba"],
    [0.5, 0.1, "cab"],
    [0.5, 0.9, "acb"],
    [0.9, 0.1, "bac"],
    [0.9, 0.9, "abc"],
  ])("乱数が %d, %d と出たら %s の順に並ぶ", (first, second, expected) => {
    vi.spyOn(Math, "random").mockReturnValueOnce(first).mockReturnValueOnce(second);

    const picked = pickRandom(["a", "b", "c"], 3);

    expect(picked.join("")).toBe(expected);
  });
});
