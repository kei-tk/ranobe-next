import { describe, expect, it } from "vitest";

import { tagLine } from "./types";

describe("tagLine", () => {
  it.each([
    [
      "ジャンル1つ・雰囲気1つ・サブジャンル2つを「·」でつなぐ",
      { genre_tags: ["ファンタジー", "恋愛"], atmosphere_tags: ["シリアス", "コメディ"], sub_genre_tags: ["学園", "幼なじみ", "異世界"] },
      "ファンタジー · シリアス · 学園 · 幼なじみ",
    ],
    [
      "足りないカテゴリは飛ばす",
      { genre_tags: [], atmosphere_tags: ["ほのぼの"], sub_genre_tags: ["日常"] },
      "ほのぼの · 日常",
    ],
    ["タグが1つもなければ空", { genre_tags: [], atmosphere_tags: [], sub_genre_tags: [] }, ""],
  ])("%s", (_, card, expected) => {
    const line = tagLine(card);

    expect(line).toBe(expected);
  });
});
