import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { parseSearchState, searchHref } from "@/features/search/params";

import { SearchControls, SelectedTags } from "./search-controls";

// さがすの、AND / OR・並び順・表示の切り替えと、選んだタグの一覧
const meta = {
  title: "さがす/条件の切り替え",
  component: SearchControls,
  args: { state: parseSearchState({}) },
  decorators: [(Story) => <div className="w-[1000px]">{Story()}</div>],
} satisfies Meta<typeof SearchControls>;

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
  render: (args) => <SelectedTags {...args} />,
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
