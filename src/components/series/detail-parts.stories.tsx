import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { searchHref } from "@/features/search/params";
import { SERIES } from "@/test/story-data";

import { Credits, LibrarySkeleton, SynopsisSkeleton, TagTable, TagTableSkeleton } from "./detail-parts";

// 作品詳細で、書影あり・なしの両方の版が使う部品
const meta = {
  title: "作品/詳細の部品",
  component: TagTable,
  args: { series: { ...SERIES, sub_genre_tags: ["魔法", "学園", "成長", "願い"] } },
  decorators: [(Story) => <div className="w-[640px]">{Story()}</div>],
} satisfies Meta<typeof TagTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tags: Story = {
  name: "タグの表",
  play: async ({ canvas }) => {
    // 押すと、そのタグだけで絞り込んだ「さがす」に移る
    await expect(canvas.getByRole("link", { name: "学園" })).toHaveAttribute("href", searchHref({ subGenres: ["学園"] }));
  },
};

export const TagsWithoutAtmosphere: Story = {
  name: "タグの表 (雰囲気なし)",
  args: { series: { ...SERIES, atmosphere_tags: [] } },
  play: async ({ canvas }) => {
    // タグの無い分類の行は出さない
    await expect(canvas.queryByText("雰囲気")).toBeNull();
  },
};

export const AuthorAndIllustrator: Story = {
  name: "著者とイラスト",
  render: ({ series }) => <Credits series={series} className="text-sm" />,
  play: async ({ canvas, args }) => {
    // 著者名を押すと、その著者の作品で検索する
    await expect(canvas.getByRole("link", { name: "青木 空" })).toHaveAttribute(
      "href",
      searchHref({ author: args.series.author ?? "" }),
    );
  },
};

export const Skeletons: Story = {
  name: "読み込み中",
  render: () => (
    <div className="flex flex-col gap-8">
      <LibrarySkeleton />
      <TagTableSkeleton />
      <SynopsisSkeleton lines={4} lineHeight="h-[29px]" />
    </div>
  ),
};
