import { describe, expect, it } from "vitest";

import { rarestShared, recommendReason, shorten, similarReason } from "./reasons";

// 作品数 (少ないほど珍しい)
const COUNTS = new Map([
  ["ファンタジー", 900],
  ["恋愛", 600],
  ["学園", 400],
  ["SF", 50],
  ["幼なじみ", 30],
]);

function work(over: { title?: string; author?: string | null; genres?: string[]; subs?: string[] } = {}) {
  return {
    series_title: over.title ?? "作品",
    author: over.author ?? null,
    genre_tags: over.genres ?? [],
    sub_genre_tags: over.subs ?? [],
  };
}

describe("rarestShared", () => {
  it.each([
    ["両方にあるタグを、作品数の少ない順に take 個まで返す", ["ファンタジー", "恋愛", "SF"], ["SF", "恋愛", "ファンタジー"], ["SF", "恋愛"]],
    ["作品数が分からないタグは 0 件として先に並べる", ["恋愛", "新しいタグ"], ["恋愛", "新しいタグ"], ["新しいタグ", "恋愛"]],
    ["共通するタグがなければ空", ["恋愛"], ["SF"], []],
  ])("%s", (_, a, b, expected) => {
    const shared = rarestShared(a, b, COUNTS, 2);

    expect(shared).toEqual(expected);
  });
});

describe("similarReason", () => {
  const BASE = work({ author: "著者A", genres: ["SF", "恋愛", "ファンタジー"] });

  it.each([
    [
      "同じ著者なら「同じ著者」を先頭に付け、珍しい共通ジャンルを2つ続ける",
      work({ author: "著者A", genres: ["ファンタジー", "恋愛", "SF"] }),
      "同じ著者 · #SF #恋愛",
    ],
    ["著者が違えば共通ジャンルだけ", work({ author: "著者B", genres: ["恋愛", "ファンタジー"] }), "#恋愛 #ファンタジー"],
    ["同じ著者で共通ジャンルがなければ「同じ著者」だけ", work({ author: "著者A", genres: ["ホラー"] }), "同じ著者"],
  ])("%s", (_, card, expected) => {
    const reason = similarReason(card, BASE, COUNTS);

    expect(reason).toBe(expected);
  });

  it("著者が両方とも不明なら、同じ著者とはみなさない", () => {
    const unknownAuthors = [work({ genres: ["ホラー"] }), work({ genres: ["SF"] })] as const;

    const reason = similarReason(...unknownAuthors, COUNTS);

    expect(reason).toBe("");
  });
});

describe("recommendReason", () => {
  it("1. 元の作品に同じ著者があれば、その作品名を出す (共通タグより優先)", () => {
    const sources = [
      work({ title: "別の作品", author: "著者B", genres: ["恋愛"], subs: ["幼なじみ"] }),
      work({ title: "著者Aの作品", author: "著者A" }),
    ];
    const card = work({ author: "著者A", genres: ["恋愛"], subs: ["幼なじみ"] });

    const reason = recommendReason(card, sources, COUNTS);

    expect(reason).toBe("『著者Aの作品』と同じ著者");
  });

  it("2. 共通するタグが2つ以上あれば、珍しい順に2つ出す", () => {
    const sources = [work({ genres: ["恋愛"], subs: ["学園"] }), work({ subs: ["幼なじみ"] })];
    const card = work({ author: "著者C", genres: ["恋愛", "ファンタジー"], subs: ["学園", "幼なじみ"] });

    const reason = recommendReason(card, sources, COUNTS);

    expect(reason).toBe("#幼なじみ #学園 がお気に入りに近い");
  });

  // 境界値: 共通タグがちょうど2つでも 2. になる (上のテストは3つ)
  it("2. 共通するタグがちょうど2つでも、珍しい順に2つ出す", () => {
    const sources = [work({ genres: ["恋愛"] }), work({ subs: ["幼なじみ"] })];
    const card = work({ author: "著者C", genres: ["恋愛", "ファンタジー"], subs: ["幼なじみ"] });

    const reason = recommendReason(card, sources, COUNTS);

    expect(reason).toBe("#幼なじみ #恋愛 がお気に入りに近い");
  });

  // 境界値: 共通タグが1つだと 2. にはならない
  it("3. 共通するタグが1つ以下なら、元の作品に多いタグ (傾向) を出す", () => {
    const sources = [work({ genres: ["恋愛"] }), work({ genres: ["恋愛"] })];
    const card = work({ genres: ["SF", "恋愛"], subs: ["宇宙"] });

    const reason = recommendReason(card, sources, COUNTS);

    expect(reason).toBe("#恋愛 #SF の傾向から");
  });

  it("タグが1つもなければ理由を付けない", () => {
    const reason = recommendReason(work(), [work({ genres: ["恋愛"] })], COUNTS);

    expect(reason).toBeUndefined();
  });

  it("著者が両方とも不明なら、同じ著者とはみなさない", () => {
    const reason = recommendReason(work({ genres: ["SF"] }), [work({ title: "不明な作品" })], COUNTS);

    expect(reason).toBe("#SF の傾向から");
  });

  it("渡した作品のタグの並びを書き換えない", () => {
    const card = work({ genres: ["SF", "恋愛"], subs: ["宇宙"] });

    recommendReason(card, [work({ genres: ["恋愛"] })], COUNTS);

    expect(card).toEqual(work({ genres: ["SF", "恋愛"], subs: ["宇宙"] }));
  });

  it("長い作品名は12文字で切る", () => {
    const sources = [work({ title: "あいうえおかきくけこさしすせそ", author: "著者A" })];

    const reason = recommendReason(work({ author: "著者A" }), sources, COUNTS);

    expect(reason).toBe("『あいうえおかきくけこさし…』と同じ著者");
  });
});

describe("shorten", () => {
  // 境界値: 12文字まではそのまま、13文字から切る
  it.each([
    ["あいうえおかきくけこさし", "あいうえおかきくけこさし"],
    ["あいうえおかきくけこさしす", "あいうえおかきくけこさし…"],
  ])("%s → %s", (title, expected) => {
    const short = shorten(title);

    expect(short).toBe(expected);
  });

  it("絵文字などの2文字分の文字を途中で切らない", () => {
    const short = shorten("😀".repeat(13));

    expect(short).toBe(`${"😀".repeat(12)}…`);
  });
});
