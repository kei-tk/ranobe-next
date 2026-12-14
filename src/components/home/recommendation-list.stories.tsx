import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { RECOMMENDED } from "@/test/story-data";

import { RecommendationList } from "./recommendation-list";

// ホームのあなたへのおすすめの中身。作品を出せないときは、理由に合わせた案内を出す
const meta = {
  title: "ホーム/あなたへのおすすめ",
  component: RecommendationList,
  decorators: [(Story) => <div className="w-[1000px]">{Story()}</div>],
} satisfies Meta<typeof RecommendationList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Recommended: Story = {
  name: "おすすめがある",
  args: { cards: RECOMMENDED },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("link", { name: /星降る街の魔法使い/ })[0]).toBeVisible();
  },
};

export const NoRecords: Story = {
  name: "まだ記録がない",
  args: { cards: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/を押すと、ここにおすすめが表示されます/)).toBeVisible();
  },
};

export const Failed: Story = {
  name: "計算に失敗した",
  args: { cards: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/おすすめを読み込めませんでした/)).toBeVisible();
  },
};
