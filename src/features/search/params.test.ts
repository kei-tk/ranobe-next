import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  parseSearchState,
  searchHref,
  selectedTags,
  toQueryString,
  toggleTag,
  type SearchState,
} from "./params";

// テストは既定で書影ありの版 (NEXT_PUBLIC_UI_VARIANT 未設定) として動く
const DEFAULT: SearchState = {
  q: "",
  genres: [],
  atmospheres: [],
  subGenres: [],
  mode: "and",
  sort: "new",
  view: "cover",
  author: "",
};

const FULL_QUERY = "q=魔法&genre=恋愛,ファンタジー&atmosphere=シリアス&sub=学園&mode=or&sort=title&view=list&author=著者A";
const FULL_STATE: SearchState = {
  q: "魔法",
  genres: ["恋愛", "ファンタジー"],
  atmospheres: ["シリアス"],
  subGenres: ["学園"],
  mode: "or",
  sort: "title",
  view: "list",
  author: "著者A",
};

const tags = (n: number) => Array.from({ length: n }, (_, i) => `タグ${i}`).join(",");

describe("parseSearchState", () => {
  it("何も指定がなければ初期値になる", () => {
    const state = parseSearchState({});

    expect(state).toEqual(DEFAULT);
  });

  it.each([
    ["URLSearchParams", new URLSearchParams(FULL_QUERY)],
    ["オブジェクト", Object.fromEntries(new URLSearchParams(FULL_QUERY))],
  ])("%s からすべての条件を読む", (_, raw) => {
    const state = parseSearchState(raw);

    expect(state).toEqual(FULL_STATE);
  });

  it("タグはカンマで分け、前後の空白・空の要素・重複を取り除く", () => {
    const state = parseSearchState({ genre: " 恋愛, ,ファンタジー,恋愛 ," });

    expect(state.genres).toEqual(["恋愛", "ファンタジー"]);
  });

  // 境界値: 30個までは残し、31個目から捨てる
  it.each([
    [30, 30],
    [31, 30],
  ])("タグが%i個なら%i個にする", (given, expected) => {
    const state = parseSearchState({ sub: tags(given) });

    expect(state.subGenres).toHaveLength(expected);
  });

  // 境界値: 100文字までは残し、101文字目から捨てる
  it.each([
    ["q", 100, 100],
    ["q", 101, 100],
    ["author", 100, 100],
    ["author", 101, 100],
  ] as const)("%s が%i文字なら%i文字にする", (key, given, expected) => {
    const state = parseSearchState({ [key]: "あ".repeat(given) });

    expect(state[key]).toHaveLength(expected);
  });

  it("検索語と著者は前後の空白を取る", () => {
    const state = parseSearchState({ q: "  魔法  ", author: "  著者A  " });

    expect(state).toMatchObject({ q: "魔法", author: "著者A" });
  });

  it.each([
    [{ mode: "xor" }, { mode: "and" }],
    [{ mode: "or" }, { mode: "or" }],
    [{ sort: "random" }, { sort: "new" }],
    [{ sort: "popularity" }, { sort: "popularity" }],
    [{ sort: "title" }, { sort: "title" }],
  ])("%o は %o として扱う (想定外の値は初期値)", (raw, expected) => {
    const state = parseSearchState(raw);

    expect(state).toMatchObject(expected);
  });

  it.each([
    ["list", "list"],
    ["syn", "cover"], // あらすじ型は書影なしの版の表示
    ["<script>", "cover"],
  ])("表示 %o は %o として扱う (この版で選べるものだけを受け付ける)", (view, expected) => {
    const state = parseSearchState({ view });

    expect(state.view).toBe(expected);
  });

  it.each([
    ["配列", { q: ["一つ目", "二つ目"] }],
    ["URLSearchParams", new URLSearchParams("q=一つ目&q=二つ目")],
  ])("同じキーが複数あるときは1つ目を使う (%s)", (_, raw) => {
    const state = parseSearchState(raw);

    expect(state.q).toBe("一つ目");
  });
});

describe("toQueryString", () => {
  it.each([
    ["すべて初期値", DEFAULT],
    ["空", {}],
  ])("条件が%sなら空文字を返す", (_, state) => {
    const qs = toQueryString(state);

    expect(qs).toBe("");
  });

  it("初期値と違う条件だけを書く", () => {
    const state: SearchState = { ...DEFAULT, q: "魔法", genres: ["恋愛", "ファンタジー"], sort: "popularity" };

    const qs = toQueryString(state);

    expect(qs).toBe(`?${new URLSearchParams({ q: "魔法", genre: "恋愛,ファンタジー", sort: "popularity" })}`);
  });

  it.each<Partial<SearchState>>([
    {},
    { q: "魔法 少女", author: "著者A" },
    { genres: ["恋愛"], atmospheres: ["シリアス", "ほのぼの"], subGenres: ["学園", "幼なじみ"], mode: "or" },
    { sort: "title", view: "list" },
    { q: "&=?#,", genres: ["A&B"] },
  ])("条件 %o を URL にして読み直すと元に戻る", (partial) => {
    const state = { ...DEFAULT, ...partial };

    const restored = parseSearchState(new URLSearchParams(toQueryString(state)));

    expect(restored).toEqual(state);
  });

  it.each([
    [{}, "/search"],
    [{ sort: "title" as const }, "/search?sort=title"],
  ])("searchHref(%o) は %s", (state, expected) => {
    const href = searchHref(state);

    expect(href).toBe(expected);
  });
});

describe("toggleTag", () => {
  it("選んでいないタグを足す", () => {
    const state = toggleTag(DEFAULT, "genre", "恋愛");

    expect(state.genres).toEqual(["恋愛"]);
  });

  it("選んでいるタグを外す", () => {
    const state = toggleTag({ ...DEFAULT, genres: ["恋愛", "SF"] }, "genre", "恋愛");

    expect(state.genres).toEqual(["SF"]);
  });

  it.each([
    ["genre", { genres: ["学園"] }],
    ["atmosphere", { atmospheres: ["学園"] }],
    ["sub_genre", { subGenres: ["学園"] }],
  ] as const)("カテゴリ %s に対応する条件だけを変える", (category, changed) => {
    const state = toggleTag(DEFAULT, category, "学園");

    expect(state).toEqual({ ...DEFAULT, ...changed });
  });

  it("元の条件は書き換えない", () => {
    const before = { ...DEFAULT, genres: ["恋愛"] };

    toggleTag(before, "genre", "ファンタジー");

    expect(before.genres).toEqual(["恋愛"]);
  });
});

describe("selectedTags", () => {
  it("ジャンル → 雰囲気 → サブジャンルの順に並べる", () => {
    const state = { ...DEFAULT, subGenres: ["学園"], genres: ["恋愛"], atmospheres: ["シリアス"] };

    const selected = selectedTags(state);

    expect(selected).toEqual([
      { category: "genre", tag: "恋愛" },
      { category: "atmosphere", tag: "シリアス" },
      { category: "sub_genre", tag: "学園" },
    ]);
  });
});

describe("書影なしの版", () => {
  // 版は読み込んだ時点で決まるので、環境変数を変えてから読み込み直す
  let nocover: typeof import("./params");
  beforeEach(async () => {
    vi.stubEnv("NEXT_PUBLIC_UI_VARIANT", "nocover");
    vi.resetModules();
    nocover = await import("./params");
  });

  it.each([
    [undefined, "syn"],
    ["table", "table"],
    ["card", "card"],
    ["cover", "syn"], // 書影の表示はこの版にはない
  ])("表示 %o は %o として扱う", (view, expected) => {
    const state = nocover.parseSearchState({ view });

    expect(state.view).toBe(expected);
  });

  it.each([
    ["syn", ""],
    ["card", "?view=card"],
  ] as const)("表示 %s は URL に %o と書く (初期値のあらすじ型は書かない)", (view, expected) => {
    const qs = nocover.toQueryString({ view });

    expect(qs).toBe(expected);
  });
});
