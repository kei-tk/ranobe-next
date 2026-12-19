// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { parseSearchState, type SearchState } from "@/features/search/params";
import type { FacetCount } from "@/features/search/queries";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { FacetTable, facetChips } from "./facet-table";
import { SearchNavigation } from "./search-navigation";

// 画面と同じく、今の条件は SearchNavigation から渡す
function Table({ state, ...props }: { state: SearchState } & ComponentProps<typeof FacetTable>) {
  return (
    <SearchNavigation state={state}>
      <FacetTable {...props} />
    </SearchNavigation>
  );
}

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
    expect(facetChips("genre", ALL, null, [])).toEqual([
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
    expect(facetChips("genre", ALL, null, selected).map((c) => c.tag)).toEqual(expected);
  });

  it("件数を数え終わったら、その件数で並べる (数えられていないタグは 0 件)", () => {
    const countOf = new Map([
      ["genre:恋愛", 50],
      ["genre:ファンタジー", 1],
    ]);

    expect(facetChips("genre", ALL, countOf, [])).toEqual([
      { tag: "恋愛", n: 50 },
      { tag: "ファンタジー", n: 1 },
      { tag: "SF", n: 0 },
    ]);
  });

  it("数が多くても途中で切らず、すべてのタグを返す", () => {
    expect(facetChips("sub_genre", many("sub_genre", 900), null, [])).toHaveLength(900);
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
    render(<Table state={NONE} counts={null} allTags={ALL} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("選んでいるタグの数を、分類の見出しに出す", () => {
    render(<Table state={parseSearchState({ genre: "恋愛,SF" })} counts={null} allTags={ALL} />);

    expect(screen.getByText("2件選択")).toBeInTheDocument();
  });

  it("選んでいないチップは、そのタグを足した検索へのリンクにする", () => {
    render(<Table state={parseSearchState({ genre: "恋愛" })} counts={null} allTags={ALL} />);

    expect(screen.getByRole("link", { name: "SF" })).toHaveAttribute("href", `/search?${new URLSearchParams({ genre: "恋愛,SF" })}`);
  });

  it("選んでいるチップは「選択中」と読み上げ、押すとそのタグを外す", () => {
    render(<Table state={parseSearchState({ genre: "恋愛" })} counts={null} allTags={ALL} />);

    // jsdom は CSS を当てないので、本物のブラウザと違い名前の間に空白が入らない
    expect(screen.getByRole("link", { name: /^恋愛\s*選択中$/ })).toHaveAttribute("href", "/search");
  });

  it("件数を数え終わったら、チップに件数を出す", () => {
    render(<Table state={NONE} counts={COUNTED} allTags={ALL} />);

    expect(screen.getByRole("link", { name: "ファンタジー7" })).toBeInTheDocument();
  });

  it("件数が 0 のチップはリンクにせず、押せない印を付けて出す", () => {
    render(<Table state={NONE} counts={COUNTED} allTags={ALL} />);

    const chip = screen.getByText(/^SF\d*$/);

    expect([chip.tagName, chip.getAttribute("aria-disabled")]).toEqual(["SPAN", "true"]);
  });

  it("件数を数えている途中は、チップに数字を出さない", () => {
    render(<Table state={NONE} counts={null} allTags={ALL} />);

    expect(screen.getByRole("link", { name: "ファンタジー" })).toBeInTheDocument();
  });

  // 枠の高さとスクロールは CSS なので、本物のブラウザで確かめる (facet-table.stories.tsx)
  it("サブジャンルは、件数の最も少ないタグまですべて、スクロールする枠の中に出す", () => {
    render(<Table state={NONE} counts={null} allTags={[...ALL, ...many("sub_genre", 100)]} />);

    const box = screen.getByRole("region", { name: "サブジャンルのタグ一覧" });

    expect(within(box).getByRole("link", { name: "sub_genre99" })).toBeInTheDocument();
  });

  it("ジャンルと雰囲気のチップは、スクロールする枠に入れない", () => {
    render(<Table state={NONE} counts={null} allTags={ALL} />);

    const box = screen.getByRole("region", { name: "サブジャンルのタグ一覧" });

    expect(within(box).queryByRole("link", { name: "ファンタジー" })).toBeNull();
  });
});

describe("FacetTable を Tab 1回で飛ばす枠", () => {
  it("行ごとに枠を置き、Tab ではタグに止まらず次の行の枠へ進む", async () => {
    const user = userEvent.setup();
    render(<Table state={parseSearchState({})} counts={null} allTags={[...ALL, ...many("sub_genre", 3)]} />);
    const group = (name: string) => screen.getByRole("link", { name: `${name}のタグ。Enter で中に入る` });

    await user.tab();
    expect(group("ジャンル")).toHaveFocus();
    await user.tab();
    expect(group("雰囲気")).toHaveFocus();
    await user.tab();
    expect(group("サブジャンル")).toHaveFocus();
  });
});

describe("FacetTable のチップを押したとき", () => {
  const ROMANCE = parseSearchState({ genre: "恋愛" });
  const ROMANCE_SF = parseSearchState({ genre: "恋愛,SF" });

  beforeEach(() => {
    push.mockClear();
  });

  it("選んでいないチップは、応答を待たずに選択中になり、そのタグを足した検索へ移る", () => {
    render(<Table state={ROMANCE} counts={null} allTags={ALL} />);

    fireEvent.click(screen.getByRole("link", { name: "SF" }));

    expect(screen.getByRole("link", { name: /^SF\s*選択中$/ })).toBeInTheDocument();
    expect(screen.getByText("2件選択")).toBeInTheDocument();
    expect(push).toHaveBeenCalledWith(`/search?${new URLSearchParams({ genre: "恋愛,SF" })}`, { scroll: false });
  });

  it("選んでいるチップは、応答を待たずに外れた見た目になる", () => {
    render(<Table state={ROMANCE} counts={null} allTags={ALL} />);

    fireEvent.click(screen.getByRole("link", { name: /^恋愛\s*選択中$/ }));

    expect(screen.getByRole("link", { name: "恋愛" })).toBeInTheDocument();
    expect(push).toHaveBeenCalledWith("/search", { scroll: false });
  });

  it("応答を待っているあいだに続けて押すと、前に押したタグも残した検索へ移る", () => {
    render(<Table state={ROMANCE} counts={null} allTags={ALL} />);

    fireEvent.click(screen.getByRole("link", { name: "SF" }));
    fireEvent.click(screen.getByRole("link", { name: "ファンタジー" }));

    expect(push).toHaveBeenLastCalledWith(`/search?${new URLSearchParams({ genre: "恋愛,SF,ファンタジー" })}`, { scroll: false });
  });

  // 戻ったときに、押したときの見た目が残っていると、URL と違うタグが選ばれて見える
  it("移ったあとにブラウザで元の条件に戻ると、押したタグは選ばれていない", () => {
    const { rerender } = render(<Table state={ROMANCE} counts={null} allTags={ALL} />);
    fireEvent.click(screen.getByRole("link", { name: "SF" }));

    rerender(<Table state={ROMANCE_SF} counts={null} allTags={ALL} />);
    rerender(<Table state={ROMANCE} counts={null} allTags={ALL} />);

    expect(screen.getByRole("link", { name: "SF" })).toBeInTheDocument();
  });

  it.each([
    ["Ctrl", { ctrlKey: true }],
    ["Command (Mac)", { metaKey: true }],
    ["Shift", { shiftKey: true }],
  ])("%s を押しながらのクリックは、新しいタブなどで開けるようブラウザに任せる", (_, modifier) => {
    render(<Table state={ROMANCE} counts={null} allTags={ALL} />);
    // jsdom は画面の移動ができないので、ブラウザに任されたか (止められていないか) だけを見てから止める
    let prevented: boolean | undefined;
    const record = (e: Event) => {
      prevented = e.defaultPrevented;
      e.preventDefault();
    };
    window.addEventListener("click", record);

    fireEvent.click(screen.getByRole("link", { name: "SF" }), modifier);
    window.removeEventListener("click", record);

    expect([prevented, push.mock.calls.length]).toEqual([false, 0]);
  });
});
