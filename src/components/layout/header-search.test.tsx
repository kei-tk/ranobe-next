// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 今いる画面と URL のクエリはテストごとに書き換える
const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  pathname: "/",
  params: new URLSearchParams(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  usePathname: () => nav.pathname,
  useSearchParams: () => nav.params,
}));

import { HeaderSearch } from "./header-search";

// 待ち時間 (300ms) を確かめるため、時計はテストの中で進める。
// user-event は Testing Library の非同期の待ち (本物の時計を前提にした setTimeout) を通るため、
// Vitest の偽の時計と組み合わせると止まってしまう。ここでは同期で起きる fireEvent で入力する
const input = () => screen.getByRole("searchbox", { name: "タイトル・著者名・タグで検索" });
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const pressEnter = () => fireEvent.submit(screen.getByRole("search"));
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const searchUrl = (params: Record<string, string>) => `/search?${new URLSearchParams(params)}`;

beforeEach(() => {
  vi.useFakeTimers();
  nav.pathname = "/";
  nav.params = new URLSearchParams();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("HeaderSearch", () => {
  // 境界値: 最後の入力から 299ms では送らず、300ms で送る
  it("最後の入力から300ms経つまでは移動しない", () => {
    render(<HeaderSearch />);
    type("魔");
    type("魔法");

    wait(299);

    expect(nav.push).not.toHaveBeenCalled();
  });

  it("続けて入力しても、最後の入力から300ms経ったときに1回だけ移動する", () => {
    render(<HeaderSearch />);
    type("魔");
    wait(200);
    type("魔法");

    wait(300);

    expect(nav.push.mock.calls).toEqual([[searchUrl({ q: "魔法" })]]);
  });

  it("ほかの画面からは、前後の空白を取った検索語だけを持って、さがす画面へ push する", () => {
    nav.pathname = "/series/abc";
    nav.params = new URLSearchParams({ tab: "1" });
    render(<HeaderSearch />);
    type("  魔法  ");

    wait(300);

    expect(nav.push).toHaveBeenCalledWith(searchUrl({ q: "魔法" }));
  });

  it("さがす画面では、ほかの条件を残して履歴を増やさずに (replace) 移る。続きの読み込み位置は捨てる", () => {
    nav.pathname = "/search";
    nav.params = new URLSearchParams({ genre: "恋愛", sort: "title", offset: "48" });
    render(<HeaderSearch />);
    type("魔法");

    wait(300);

    expect(nav.replace).toHaveBeenCalledWith(searchUrl({ genre: "恋愛", sort: "title", q: "魔法" }), { scroll: false });
  });

  it("入力を空にすると、URL から検索語を消す", () => {
    nav.pathname = "/search";
    nav.params = new URLSearchParams({ q: "魔法" });
    render(<HeaderSearch />);
    type("");

    wait(300);

    expect(nav.replace).toHaveBeenCalledWith("/search", { scroll: false });
  });

  it("Enter を押すと、待たずにすぐ移動する", () => {
    render(<HeaderSearch />);
    type("魔法");

    pressEnter();

    expect(nav.push).toHaveBeenCalledWith(searchUrl({ q: "魔法" }));
  });

  it("Enter で移動したあと、待ち時間が過ぎても二重に移動しない", () => {
    render(<HeaderSearch />);
    type("魔法");
    pressEnter();

    wait(1000);

    expect(nav.push).toHaveBeenCalledTimes(1);
  });

  it("空白だけを入力したら、検索語なしでさがす画面に移る", () => {
    render(<HeaderSearch />);
    type("   ");

    wait(300);

    expect(nav.push).toHaveBeenCalledWith("/search");
  });

  it("入力の途中で画面を離れたら (部品が消えたら)、あとから移動しない", () => {
    const { unmount } = render(<HeaderSearch />);
    type("魔法");
    unmount();

    wait(300);

    expect(nav.push).not.toHaveBeenCalled();
  });

  it("Enter で送っても、ページを読み込み直さない (フォームの既定の送信を止める)", () => {
    render(<HeaderSearch />);
    type("魔法");

    // fireEvent は、既定の動作が止められたときに false を返す
    const submitted = fireEvent.submit(screen.getByRole("search"));

    expect(submitted).toBe(false);
  });

  it("URL に検索語がなければ、入力欄は空", () => {
    nav.params = new URLSearchParams({ genre: "恋愛" });

    render(<HeaderSearch />);

    expect(input()).toHaveValue("");
  });

  it("戻るボタンなどで URL の検索語が変わったら、入力欄も合わせる", () => {
    nav.params = new URLSearchParams({ q: "魔法" });
    const { rerender } = render(<HeaderSearch />);

    nav.params = new URLSearchParams({ q: "勇者" });
    rerender(<HeaderSearch />);

    expect(input()).toHaveValue("勇者");
  });

  it("URL から検索語が消えたら、入力欄も空にする", () => {
    nav.params = new URLSearchParams({ q: "魔法" });
    const { rerender } = render(<HeaderSearch />);

    nav.params = new URLSearchParams();
    rerender(<HeaderSearch />);

    expect(input()).toHaveValue("");
  });
});
