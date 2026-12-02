import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { CARDS } from "@/test/story-data";

import { SeriesList, SeriesListSkeleton } from "./series-list";

// 文字中心の一覧 (あらすじ型 / 文字カード型 / 目録型)。書影なしの版のさがすと、新刊カレンダーで使う
const meta = {
  title: "作品/一覧",
  component: SeriesList,
  args: { cards: CARDS.slice(0, 4), layout: "syn" },
  decorators: [(Story) => <div className="w-[1000px]">{Story()}</div>],
} satisfies Meta<typeof SeriesList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Synopsis: Story = {
  name: "あらすじ型",
};

export const SynopsisHighlighted: Story = {
  name: "あらすじ型 (選んだタグを強調)",
  args: { highlight: ["魔法", "恋愛"] },
};

export const TextCards: Story = {
  name: "文字カード型",
  args: { layout: "card", cards: CARDS.slice(0, 6) },
};

export const Table: Story = {
  name: "目録型",
  args: { layout: "table" },
  play: async ({ canvas }) => {
    // 行ごとに作品の詳細ページへ移れる
    const links = canvas.getAllByRole("link");
    await expect(links).toHaveLength(4);
    await expect(links[0]).toHaveAttribute("href", `/series/${CARDS[0].series_id}`);
  },
};

export const TableWithCovers: Story = {
  name: "目録型 (書影と順位つき)",
  args: { layout: "table", lead: "rank", showCover: true },
};

// 読み込み中の枠と本物を上下に並べ、入れ替わったときに位置がずれないかを見比べる
export const SynopsisWithSkeleton: Story = {
  name: "読み込み中と本物 (あらすじ型)",
  render: (args) => (
    <div className="flex flex-col gap-8">
      <SeriesListSkeleton layout="syn" count={2} />
      <SeriesList {...args} cards={CARDS.slice(0, 2)} />
    </div>
  ),
};

export const TextCardsWithSkeleton: Story = {
  name: "読み込み中と本物 (文字カード型)",
  render: (args) => (
    <div className="flex flex-col gap-8">
      <SeriesListSkeleton layout="card" count={4} />
      <SeriesList {...args} layout="card" cards={CARDS.slice(0, 4)} />
    </div>
  ),
};

export const TableWithSkeleton: Story = {
  name: "読み込み中と本物 (目録型)",
  render: (args) => (
    <div className="flex flex-col gap-8">
      <SeriesListSkeleton layout="table" count={2} showCover />
      <SeriesList {...args} layout="table" showCover cards={CARDS.slice(0, 2)} />
    </div>
  ),
};
