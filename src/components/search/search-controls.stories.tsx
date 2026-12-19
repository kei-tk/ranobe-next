import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { SeriesGrid } from "@/components/series/series-card";
import { parseSearchState, searchHref, type SearchState } from "@/features/search/params";
import { CARDS } from "@/test/story-data";

import { FacetTable } from "./facet-table";
import { SearchControls, SelectedTags } from "./search-controls";
import { PendingResults, SearchNavigation } from "./search-navigation";

// 画面と同じく、今の条件は SearchNavigation から渡す
function ControlsOn({ state }: { state: SearchState }) {
  return (
    <SearchNavigation state={state}>
      <SearchControls />
    </SearchNavigation>
  );
}

// さがすの、AND / OR・並び順・表示の切り替えと、選んだタグの一覧
const meta = {
  title: "さがす/条件の切り替え",
  component: ControlsOn,
  args: { state: parseSearchState({}) },
  decorators: [(Story) => <div className="w-[1000px]">{Story()}</div>],
} satisfies Meta<typeof ControlsOn>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "条件なし",
  play: async ({ canvas }) => {
    // 今の値は aria-current で伝える。どれもリンクなので、JavaScript が無くても切り替えられる
    const sort = canvas.getByRole("group", { name: "並び順" });
    await expect(sort.querySelector('[aria-current="true"]')).toHaveTextContent("新しい順");
    await expect(canvas.getByRole("link", { name: "人気順" })).toHaveAttribute("href", searchHref({ sort: "popularity" }));
    // 条件が無いときは「条件をリセット」を出さない
    await expect(canvas.queryByRole("link", { name: "条件をリセット" })).toBeNull();
  },
};

export const WithFilters: Story = {
  name: "条件あり",
  args: { state: parseSearchState({ q: "魔法", genre: "恋愛", mode: "or", sort: "title" }) },
  play: async ({ canvas, args }) => {
    // 並び順を変えても、入力した語と選んだタグは残す
    await expect(canvas.getByRole("link", { name: "人気順" })).toHaveAttribute(
      "href",
      searchHref({ ...args.state, sort: "popularity" }),
    );
    // リセットしても、選んでいる表示 (書影・リストなど) は残す
    await expect(canvas.getByRole("link", { name: "条件をリセット" })).toHaveAttribute(
      "href",
      searchHref({ view: args.state.view }),
    );
  },
};

export const Selected: Story = {
  name: "選んだタグ",
  render: ({ state }) => (
    <SearchNavigation state={state}>
      <SelectedTags />
    </SearchNavigation>
  ),
  args: { state: parseSearchState({ author: "青木 空", genre: "恋愛,ファンタジー", sub: "学園" }) },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText("すべて含む：")).toBeVisible();
    // × を押すと、そのタグだけを外した検索に移る
    await expect(canvas.getByRole("link", { name: "学園 外す" })).toHaveAttribute(
      "href",
      searchHref({ ...args.state, subGenres: [] }),
    );
    await expect(canvas.getByRole("link", { name: "著者: 青木 空 外す" })).toHaveAttribute(
      "href",
      searchHref({ ...args.state, author: "" }),
    );
  },
};

// Storybook の偽のルーターは画面を移さないので、押したあとの見た目は、次の画面が届く前に出すものそのもの
export const Changing: Story = {
  name: "条件を変えた直後 (結果は読み込み中)",
  render: ({ state }) => (
    <SearchNavigation state={state}>
      <div className="flex flex-col gap-6">
        <SearchControls />
        <PendingResults>
          <SeriesGrid cards={CARDS} variant="cover" />
        </PendingResults>
      </div>
    </SearchNavigation>
  ),
  play: async ({ canvas, userEvent }) => {
    // 書影のカードは、題名をマウスを乗せたときだけ見せるので、あるかどうかだけを見る
    await expect(canvas.getByText(CARDS[0].series_title)).toBeInTheDocument();

    await userEvent.click(canvas.getByRole("link", { name: "人気順" }));

    // 押した並び順をすぐに選んだ見た目にし、前の条件の結果は読み込み中の枠に替える
    await expect(canvas.getByRole("link", { name: "人気順" })).toHaveAttribute("aria-current", "true");
    await expect(canvas.getByRole("status", { name: "読み込み中" })).toBeVisible();
    await expect(canvas.queryByText(CARDS[0].series_title)).toBeNull();
  },
};

// 本物と同じ 883 個。1つずつ Tab で通ると、並び順にたどり着けない数
const SUB_GENRES = Array.from({ length: 883 }, (_, i) => ({ category: "sub_genre", tag: `サブジャンル${i + 1}`, n: 1000 - i }));

export const SkipSubGenres: Story = {
  name: "サブジャンルを飛ばす (883個)",
  render: ({ state }) => (
    <SearchNavigation state={state}>
      <FacetTable counts={SUB_GENRES} allTags={SUB_GENRES} />
      <SearchControls />
    </SearchNavigation>
  ),
  play: async ({ canvas, userEvent }) => {
    const subGenres = canvas.getByRole("link", { name: "サブジャンルのタグ。Enter で中に入る" });
    subGenres.focus();

    // 883 個のタグを1つも通らず、次の Tab で最初の条件に進む
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "すべて含む（AND）" })).toHaveFocus();

    // 戻ると、タグではなくサブジャンルの枠に止まる
    await userEvent.tab({ shift: true });
    await expect(subGenres).toHaveFocus();
  },
};
