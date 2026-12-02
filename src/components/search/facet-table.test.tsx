// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { parseSearchState } from "@/features/search/params";
import type { FacetCount } from "@/features/search/queries";

import { FacetTable, facetChips } from "./facet-table";

// 条件なしのときの件数
const ALL: FacetCount[] = [
  { category: "genre", tag: "恋愛", n: 10 },
  { category: "genre", tag: "ファンタジー", n: 30 },
  { category: "genre", tag: "SF", n: 20 },
  { category: "atmosphere", tag: "シリアス", n: 99 },
];

const many = (category: string, n: number): FacetCount[] =>
  Array.from({ length: n }, (_, i) => ({ category, tag: `${category}${i}`, n: 100 - i }));

describe("facetChips", () => {
  it("そのカテゴリのタグだけを、件数の多い順に並べる", () => {
    const { visible } = facetChips("genre", ALL, null, []);

    expect(visible).toEqual([
      { tag: "ファンタジー", n: 30 },
      { tag: "SF", n: 20 },
      { tag: "恋愛", n: 10 },
    ]);
  });

  // 件数は ファンタジー 30 > SF 20 > 恋愛 10。どこにあるタグを選んでも先頭に来て、選んだもの同士は件数の多い順
  it.each([
    [["恋愛"], ["恋愛", "ファンタジー", "SF"]],
    [["SF"], ["SF", "ファンタジー", "恋愛"]],
    [["恋愛", "SF"], ["SF", "恋愛", "ファンタジー"]],
  ])("選んだタグ %o は件数によらず先頭に出す", (selected, expected) => {
    const { visible } = facetChips("genre", ALL, null, selected);

    expect(visible.map((c) => c.tag)).toEqual(expected);
  });

  it("件数を数え終わったら、その件数で並べる (数えられていないタグは 0 件)", () => {
    const countOf = new Map([
      ["genre:恋愛", 50],
      ["genre:ファンタジー", 1],
    ]);

    const { visible } = facetChips("genre", ALL, countOf, []);

    expect(visible).toEqual([
      { tag: "恋愛", n: 50 },
      { tag: "ファンタジー", n: 1 },
      { tag: "SF", n: 0 },
    ]);
  });

  // 境界値: サブジャンルは30個までを最初から出し、31個目から「すべて表示」の中に入れる
  it.each([
    [30, 30, 0],
    [31, 30, 1],
  ])("サブジャンルが%i個なら、最初に%i個・「すべて表示」に%i個", (total, shown, hidden) => {
    const { visible, rest } = facetChips("sub_genre", many("sub_genre", total), null, []);

    expect([visible.length, rest.length]).toEqual([shown, hidden]);
  });

  it("ジャンルは数が多くてもすべて最初から出す", () => {
    const { rest } = facetChips("genre", many("genre", 50), null, []);

    expect(rest).toEqual([]);
  });
});

describe("FacetTable", () => {
  const NONE = parseSearchState({});
  // 件数を数え終わったときの件数 (SF は 0件)
  const COUNTED: FacetCount[] = [
    { category: "genre", tag: "恋愛", n: 4 },
    { category: "genre", tag: "ファンタジー", n: 7 },
    { category: "atmosphere", tag: "シリアス", n: 2 },
  ];

  it.each(["ジャンル", "雰囲気", "サブジャンル"])("分類の見出し「%s」を出す", (label) => {
    render(<FacetTable state={NONE} counts={null} allTags={ALL} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("選んでいるタグの数を、分類の見出しに出す", () => {
    render(<FacetTable state={parseSearchState({ genre: "恋愛,SF" })} counts={null} allTags={ALL} />);

    expect(screen.getByText("2件選択")).toBeInTheDocument();
  });

  it("選んでいないチップは、そのタグを足した検索へのリンクにする", () => {
    render(<FacetTable state={parseSearchState({ genre: "恋愛" })} counts={null} allTags={ALL} />);

    expect(screen.getByRole("link", { name: "SF" })).toHaveAttribute("href", `/search?${new URLSearchParams({ genre: "恋愛,SF" })}`);
  });

  it("選んでいるチップは「選択中」と読み上げ、押すとそのタグを外す", () => {
    render(<FacetTable state={parseSearchState({ genre: "恋愛" })} counts={null} allTags={ALL} />);

    // jsdom は CSS を当てないので、本物のブラウザと違い名前の間に空白が入らない
    expect(screen.getByRole("link", { name: /^恋愛\s*選択中$/ })).toHaveAttribute("href", "/search");
  });

  it("件数を数え終わったら、チップに件数を出す", () => {
    render(<FacetTable state={NONE} counts={COUNTED} allTags={ALL} />);

    expect(screen.getByRole("link", { name: "ファンタジー7" })).toBeInTheDocument();
  });

  it("件数が 0 のチップはリンクにせず、押せない印を付けて出す", () => {
    render(<FacetTable state={NONE} counts={COUNTED} allTags={ALL} />);

    const chip = screen.getByText(/^SF\d*$/);

    expect([chip.tagName, chip.getAttribute("aria-disabled")]).toEqual(["SPAN", "true"]);
  });

  it("件数を数えている途中は、チップに数字を出さない", () => {
    render(<FacetTable state={NONE} counts={null} allTags={ALL} />);

    expect(screen.getByRole("link", { name: "ファンタジー" })).toBeInTheDocument();
  });

  it("最初に出す数を超えたタグは「すべて表示」の中にしまう", () => {
    render(<FacetTable state={NONE} counts={null} allTags={many("sub_genre", 32)} />);

    expect(screen.getByText("すべて表示 (ほか2件)")).toBeInTheDocument();
  });

  // 「すべて表示」の中も、最初に出すチップと同じく件数の有無を切り替える
  // (sub_genre31 は 32個のうち件数が最も少なく、しまわれる側に入る)
  it.each([
    ["数え終わったら件数を出す", many("sub_genre", 32), "sub_genre3169"],
    ["数えている途中は数字を出さない", null, "sub_genre31"],
  ])("「すべて表示」の中のチップも、%s", (_, counts, name) => {
    render(<FacetTable state={NONE} counts={counts} allTags={many("sub_genre", 32)} />);

    expect(screen.getByRole("link", { name })).toBeInTheDocument();
  });
});
