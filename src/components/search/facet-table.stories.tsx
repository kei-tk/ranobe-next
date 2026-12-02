import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent } from "storybook/test";

import { parseSearchState, searchHref } from "@/features/search/params";
import { ALL_TAGS, COUNTS_FOR_MAGIC } from "@/test/story-data";

import { FacetTable, FacetTableSkeleton } from "./facet-table";

// さがすの、タグで絞り込む表 (docs/ui-design.md §3.2)
const meta = {
  title: "さがす/タグの表",
  component: FacetTable,
  args: { state: parseSearchState({}), counts: ALL_TAGS, allTags: ALL_TAGS },
  decorators: [(Story) => <div className="w-[1000px]">{Story()}</div>],
} satisfies Meta<typeof FacetTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "条件なし",
  play: async ({ canvas }) => {
    // 押すと、そのタグを足した検索に移るリンク
    await expect(canvas.getByRole("link", { name: "恋愛 760" })).toHaveAttribute(
      "href",
      searchHref({ genres: ["恋愛"] }),
    );
  },
};

export const WithSelection: Story = {
  name: "タグを選んでいる",
  args: { state: parseSearchState({ q: "魔法", genre: "恋愛", sub: "学園" }), counts: COUNTS_FOR_MAGIC },
  play: async ({ canvas }) => {
    // 選んだタグは件数によらず先頭に出し、「選択中」と読み上げる。押すと外れる
    const chip = canvas.getByRole("link", { name: "恋愛 45 選択中" });
    await expect(chip).toHaveAttribute("href", searchHref({ q: "魔法", subGenres: ["学園"] }));
    await expect(canvas.getAllByText("1件選択")).toHaveLength(2);
  },
};

export const ZeroCount: Story = {
  name: "0件のタグ (押せない)",
  args: { state: parseSearchState({ q: "魔法" }), counts: COUNTS_FOR_MAGIC },
  play: async ({ canvas }) => {
    // 0件のタグはリンクにせず、押せない印を付ける
    const sf = canvas.getByText("SF").closest("span");
    await expect(sf).toHaveAttribute("aria-disabled", "true");
    await expect(canvas.queryByRole("link", { name: /^SF/ })).toBeNull();
  },
};

export const Counting: Story = {
  name: "件数を数えている途中",
  args: { counts: null },
  play: async ({ canvas }) => {
    // 数え終わるまでは数字を出さない (古い件数を見せない)
    await expect(canvas.getByRole("link", { name: "恋愛" })).toBeVisible();
  },
};

// jsdom では CSS が効かないので確かめられない「閉じているあいだは見えない」を、本物のブラウザで確かめる
export const ShowAll: Story = {
  name: "サブジャンルをすべて表示",
  play: async ({ canvas }) => {
    // 32個のうち件数の少ない2個は「すべて表示」の中にしまってある
    const hidden = canvas.getByRole("link", { name: "喫茶店 28", hidden: true });
    await expect(hidden).not.toBeVisible();

    await userEvent.click(canvas.getByText("すべて表示 (ほか2件)"));

    await expect(hidden).toBeVisible();
    await expect(canvas.getByText("閉じる")).toBeVisible();
  },
};

export const Skeleton: Story = {
  name: "読み込み中",
  render: () => <FacetTableSkeleton />,
};
