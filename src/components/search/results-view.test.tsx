// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { parseSearchState, type SearchState } from "@/features/search/params";
import type { SeriesCard } from "@/features/series/types";

import { ResultsView } from "./results-view";

function card(id: string): SeriesCard {
  return {
    series_id: id,
    series_title: `作品${id}`,
    author: "著者",
    illustrator: null,
    imprint: "文庫",
    volume_count: 3,
    latest_published_date: "2026-11-20",
    popularity_score: null,
    genre_tags: ["恋愛"],
    atmosphere_tags: [],
    sub_genre_tags: [],
    cover_image_url: null,
    synopsis: "あらすじ",
  };
}

// あらすじ型で確かめる (書影の画像を使わない表示)
const STATE: SearchState = { ...parseSearchState({ q: "魔法" }), view: "syn" };

// /api/search の代わり。返す作品と成否を決め、呼ばれた URL を記録する
function stubFetch(cards: SeriesCard[], ok = true) {
  const fetch = vi.fn<(url: string) => Promise<Response>>(async () => ({ ok, json: async () => ({ cards }) }) as Response);
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

// 返事を、テストの好きなときに返せるようにする
const unfinished: (() => void)[] = [];
function stubPendingFetch(cards: SeriesCard[]) {
  const response = Promise.withResolvers<Response>();
  vi.stubGlobal("fetch", vi.fn(() => response.promise));
  const respond = () => response.resolve({ ok: true, json: async () => ({ cards }) } as Response);
  unfinished.push(respond);
  return respond;
}

// React は進行中の非同期のトランジションをまとめて扱うので、読み込みの途中のまま終わったテストがあると、
// 次のテストのトランジションも終わらなくなる。テストの間で影響しないよう、毎回必ず返事を返す
afterEach(async () => {
  await act(async () => unfinished.splice(0).forEach((respond) => respond()));
});

const FAILED = "読み込めませんでした。もう一度お試しください";

// 並んでいる作品 (各作品は詳細ページへのリンク)
const shownIds = () => screen.getAllByRole("link").map((a) => a.getAttribute("href"));
// 読み込みの結果は、クリックが終わったあとに描かれることがあるので、waitFor か findBy で待ってから確かめる
const moreButton = () => screen.getByRole("button", { name: /さらに見る|読み込み中/ });

describe("ResultsView", () => {
  it("まだ残りがあれば、残りの件数を付けて「さらに見る」を出す", () => {
    render(<ResultsView state={STATE} initial={[card("1"), card("2")]} total={5} />);

    expect(moreButton()).toHaveTextContent("さらに見る (残り3件)");
  });

  it("全件そろっていれば「さらに見る」を出さない", () => {
    render(<ResultsView state={STATE} initial={[card("1")]} total={1} />);

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("押すと、同じ条件で、今の件数を offset にして続きを取る", async () => {
    const fetch = stubFetch([]);
    render(<ResultsView state={STATE} initial={[card("1"), card("2")]} total={4} />);

    await userEvent.click(moreButton());

    const url = new URL(fetch.mock.calls[0][0], "http://localhost");
    expect({ path: url.pathname, ...Object.fromEntries(url.searchParams) }).toEqual({
      path: "/api/search",
      q: "魔法",
      view: "syn",
      offset: "2",
    });
  });

  it("条件が初期値だけでも、正しい URL で続きを取る", async () => {
    const fetch = stubFetch([]);
    render(<ResultsView state={parseSearchState({})} initial={[]} total={10} />);

    await userEvent.click(moreButton());

    expect(fetch).toHaveBeenCalledWith("/api/search?offset=0");
  });

  it("取った作品を後ろに足し、すでに出ている作品は2回出さない", async () => {
    stubFetch([card("2"), card("3"), card("4")]);
    render(<ResultsView state={STATE} initial={[card("1"), card("2")]} total={9} />);

    await userEvent.click(moreButton());

    await waitFor(() => expect(shownIds()).toEqual(["/series/1", "/series/2", "/series/3", "/series/4"]));
  });

  it("全件そろったら「さらに見る」を消す", async () => {
    stubFetch([card("3")]);
    render(<ResultsView state={STATE} initial={[card("1"), card("2")]} total={3} />);

    await userEvent.click(moreButton());

    await waitFor(() => expect(screen.queryByRole("button")).toBeNull());
  });

  it("読み込んでいる間は、ボタンを押せない", async () => {
    stubPendingFetch([]);
    render(<ResultsView state={STATE} initial={[card("1")]} total={3} />);

    await userEvent.click(moreButton());

    expect(moreButton()).toBeDisabled();
  });

  it("読み込んでいる間は、読み込み中の枠を出す", async () => {
    stubPendingFetch([]);
    render(<ResultsView state={STATE} initial={[card("1")]} total={3} />);

    await userEvent.click(moreButton());

    expect(screen.getByRole("status", { name: "読み込み中" })).toBeInTheDocument();
  });

  it("読み込みが終わったら、読み込み中の枠を消す", async () => {
    const respond = stubPendingFetch([card("2")]);
    render(<ResultsView state={STATE} initial={[card("1")]} total={3} />);
    await userEvent.click(moreButton());

    await act(async () => respond());

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("最初は、失敗したことを知らせない", () => {
    render(<ResultsView state={STATE} initial={[card("1")]} total={3} />);

    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("取得に失敗したら、失敗したことを知らせる", async () => {
    stubFetch([], false);
    render(<ResultsView state={STATE} initial={[card("1")]} total={3} />);

    await userEvent.click(moreButton());

    expect(await screen.findByText(FAILED)).toBeInTheDocument();
  });

  it("取得に失敗しても、もう一度押せる", async () => {
    stubFetch([], false);
    render(<ResultsView state={STATE} initial={[card("1")]} total={3} />);

    await userEvent.click(moreButton());

    await waitFor(() => expect(moreButton()).toBeEnabled());
  });

  it("失敗のあと、もう一度押して取れたら、失敗の知らせを消す", async () => {
    const fetch = stubFetch([], false);
    render(<ResultsView state={STATE} initial={[card("1")]} total={3} />);
    await userEvent.click(moreButton());
    await waitFor(() => expect(moreButton()).toBeEnabled());
    fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ cards: [card("2")] }) } as Response);

    await userEvent.click(moreButton());

    await waitFor(() => expect(screen.queryByText(FAILED)).toBeNull());
  });
});
