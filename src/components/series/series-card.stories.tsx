import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { CARDS, RECOMMENDED } from "@/test/story-data";

import {
  SeriesCardSkeleton,
  SeriesCardView,
  SeriesGrid,
  SeriesGridSkeleton,
  SeriesRow,
  SeriesRowSkeleton,
} from "./series-card";

// 作品カード (docs/ui-design.md §2.1)。並べ方 (グリッド・横スクロール) と、読み込み中の枠も
const meta = {
  title: "作品/カード",
  component: SeriesCardView,
  args: { card: CARDS[0], variant: "list" },
  decorators: [
    (Story) => (
      <div className="w-[156px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SeriesCardView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = {
  name: "一覧 (タグ行つき)",
  play: async ({ canvas, args }) => {
    // カード全体が、詳細ページへの1つのリンクになっている
    const link = canvas.getByRole("link");
    await expect(link).toHaveAttribute("href", `/series/${args.card.series_id}`);
    await expect(canvas.getByText("ファンタジー · ほのぼの · 魔法 · 学園")).toBeVisible();
  },
};

export const Recommend: Story = {
  name: "おすすめ (理由つき)",
  args: { card: RECOMMENDED[1], variant: "recommend" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("#魔法 #学園 がお気に入りに近い")).toBeVisible();
  },
};

export const Release: Story = {
  name: "新作 (発売日と巻数)",
  args: { card: CARDS[2], variant: "release" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("11/10(火) 発売 · 全12巻")).toBeVisible();
  },
};

export const NoCover: Story = {
  name: "書影なし",
  args: { card: CARDS[4] },
  play: async ({ canvas }) => {
    // 画像の代わりのアイコンにも、作品名つきの代わりの文を付ける
    await expect(canvas.getByRole("img", { name: "宇宙船の料理人の書影なし" })).toBeVisible();
  },
};

export const LongTitle: Story = {
  name: "長いタイトル (2行で切る)",
  args: { card: CARDS[5] },
};

export const Cover: Story = {
  name: "書影ビュー",
  args: { card: CARDS[0], variant: "cover" },
  decorators: [
    (Story) => (
      <div className="w-[124px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas, args }) => {
    // 文字が書影の上に重なるので、リンクの title でも作品名が分かるようにする
    await expect(canvas.getByRole("link")).toHaveAttribute("title", args.card.series_title);
  },
};

export const Skeleton: Story = {
  name: "読み込み中",
  render: () => <SeriesCardSkeleton variant="recommend" />,
};

// --- 並べ方 ---

export const Grid: Story = {
  name: "グリッド (さがすの標準)",
  decorators: [(Story) => <div className="w-[760px]">{Story()}</div>],
  render: () => <SeriesGrid cards={CARDS} variant="list" />,
};

export const CoverGrid: Story = {
  name: "グリッド (書影ビュー)",
  decorators: [(Story) => <div className="w-[760px]">{Story()}</div>],
  render: () => <SeriesGrid cards={CARDS} variant="cover" />,
};

export const Row: Story = {
  name: "横スクロールの1行 (ホーム)",
  decorators: [(Story) => <div className="w-[760px]">{Story()}</div>],
  render: () => <SeriesRow cards={RECOMMENDED} variant="recommend" />,
};

// 読み込み中の枠と本物を並べ、入れ替わったときに位置がずれないかを見比べる
export const GridWithSkeleton: Story = {
  name: "読み込み中と本物 (グリッド)",
  decorators: [(Story) => <div className="w-[760px]">{Story()}</div>],
  render: () => (
    <div className="grid grid-cols-2 gap-6">
      <SeriesGridSkeleton variant="list" count={4} />
      <SeriesGrid cards={CARDS.slice(0, 4)} variant="list" />
    </div>
  ),
};

export const RowWithSkeleton: Story = {
  name: "読み込み中と本物 (横スクロール)",
  decorators: [(Story) => <div className="w-[760px]">{Story()}</div>],
  render: () => (
    <div className="flex flex-col gap-6">
      <SeriesRowSkeleton variant="release" count={5} />
      <SeriesRow cards={CARDS.slice(0, 5)} variant="release" />
    </div>
  ),
};
