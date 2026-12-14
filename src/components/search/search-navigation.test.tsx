// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { parseSearchState, searchHref, type SearchState } from "@/features/search/params";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import {
  PendingCount,
  PendingResults,
  SearchLink,
  SearchNavigation,
  announceSearch,
  useSearchNavigation,
} from "./search-navigation";

const ROMANCE = parseSearchState({ genre: "恋愛" });
const ROMANCE_SF = parseSearchState({ genre: "恋愛,SF" });
const ROMANCE_SF_FANTASY = parseSearchState({ genre: "恋愛,SF,ファンタジー" });

// 画面に出している条件 (押した先を待っている間は、押した先の条件)
function Shown() {
  const { state } = useSearchNavigation();
  return <p data-testid="shown">{searchHref(state)}</p>;
}

// さがすの画面と同じ並び: 件数・条件を変えるリンク・結果。state はサーバーが描いた今の条件
function Page({ state }: { state: SearchState }) {
  return (
    <SearchNavigation state={state}>
      <PendingCount>
        <span>12件</span>
      </PendingCount>
      <Shown />
      <SearchLink next={ROMANCE}>恋愛だけ</SearchLink>
      <SearchLink next={ROMANCE_SF}>SF を足す</SearchLink>
      <SearchLink next={ROMANCE_SF_FANTASY}>ファンタジーも足す</SearchLink>
      <PendingResults>
        <p>前の結果</p>
      </PendingResults>
    </SearchNavigation>
  );
}

const shown = () => screen.getByTestId("shown").textContent;
const loading = () => screen.queryByRole("status", { name: "読み込み中" }) !== null;

describe("SearchNavigation", () => {
  beforeEach(() => {
    push.mockClear();
  });

  it("条件を変えると、画面が届く前から件数と結果を読み込み中にし、押した先の条件を出す", () => {
    render(<Page state={ROMANCE} />);

    fireEvent.click(screen.getByRole("link", { name: "SF を足す" }));

    expect(loading()).toBe(true);
    expect(screen.queryByText("12件")).toBeNull();
    expect(screen.queryByText("前の結果")).toBeNull();
    expect(shown()).toBe(searchHref(ROMANCE_SF));
    expect(push).toHaveBeenCalledWith(searchHref(ROMANCE_SF), { scroll: false });
  });

  it("押した先の画面が届いたら、読み込み中をやめて届いた結果を出す", () => {
    const { rerender } = render(<Page state={ROMANCE} />);
    fireEvent.click(screen.getByRole("link", { name: "SF を足す" }));

    rerender(<Page state={ROMANCE_SF} />);

    expect(loading()).toBe(false);
    expect(screen.getByText("前の結果")).toBeInTheDocument();
    expect(shown()).toBe(searchHref(ROMANCE_SF));
  });

  // 続けて押すと、1つ目の画面が先に届くことがある。そこで読み込み中をやめると、1つ目の結果が一瞬出てしまう
  it("続けて押したとき、途中の画面が先に届いても、最後に押した先の画面を待ち続ける", () => {
    const { rerender } = render(<Page state={ROMANCE} />);
    fireEvent.click(screen.getByRole("link", { name: "SF を足す" }));
    fireEvent.click(screen.getByRole("link", { name: "ファンタジーも足す" }));

    rerender(<Page state={ROMANCE_SF} />);
    expect([loading(), shown()]).toEqual([true, searchHref(ROMANCE_SF_FANTASY)]);

    rerender(<Page state={ROMANCE_SF_FANTASY} />);
    expect([loading(), shown()]).toEqual([false, searchHref(ROMANCE_SF_FANTASY)]);
  });

  it("押した先と関係のない条件に移ったら (ブラウザで戻ったなど)、その条件のとおりに出す", () => {
    const { rerender } = render(<Page state={ROMANCE_SF} />);
    fireEvent.click(screen.getByRole("link", { name: "ファンタジーも足す" }));

    rerender(<Page state={ROMANCE} />);

    expect([loading(), shown()]).toEqual([false, searchHref(ROMANCE)]);
  });

  it("今と同じ条件へのリンク (選ばれている並び順など) は、押しても何もしない", () => {
    render(<Page state={ROMANCE} />);

    fireEvent.click(screen.getByRole("link", { name: "恋愛だけ" }));

    expect([loading(), push.mock.calls.length]).toEqual([false, 0]);
  });

  it("リンク先は条件の URL (JavaScript が無くても、新しいタブで開いても同じ画面になる)", () => {
    render(<Page state={ROMANCE} />);

    expect(screen.getByRole("link", { name: "SF を足す" })).toHaveAttribute("href", searchHref(ROMANCE_SF));
  });
});

// ヘッダーの検索欄は SearchNavigation の外にあるので、announceSearch で知らせる
describe("announceSearch", () => {
  it("ヘッダーの検索欄で語を変えると、届くまで読み込み中にし、入れた語の条件を出す", () => {
    render(<Page state={ROMANCE} />);

    act(() => announceSearch(`/search?${new URLSearchParams({ genre: "恋愛", q: "魔法" })}`));

    expect(loading()).toBe(true);
    expect(shown()).toBe(searchHref({ ...ROMANCE, q: "魔法" }));
  });

  it("さがすの画面が開いていないときは何もしない", () => {
    const { unmount } = render(<Page state={ROMANCE} />);
    unmount();

    expect(() => announceSearch("/search?q=魔法")).not.toThrow();
  });
});
