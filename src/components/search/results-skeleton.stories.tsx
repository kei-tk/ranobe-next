import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { ResultsSkeleton } from "./results-skeleton";

// さがすの検索結果の読み込み中の枠。条件を変えた直後と、結果を待つ間に出す。表示 (view) ごとに、本物の並べ方と同じ形
// (書影ありの版は 書影 / リスト、書影なしの版は あらすじ / カード / 表)
const meta = {
  title: "さがす/検索結果の読み込み中",
  component: ResultsSkeleton,
  args: { view: "cover" },
  decorators: [(Story) => <div className="w-[1000px]">{Story()}</div>],
  play: async ({ canvas }) => {
    // 画面の読み上げには「読み込み中」とだけ伝える
    await expect(canvas.getByRole("status", { name: "読み込み中" })).toBeVisible();
  },
} satisfies Meta<typeof ResultsSkeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Cover: Story = { name: "書影" };
export const List: Story = { name: "リスト", args: { view: "list" } };
export const Synopsis: Story = { name: "あらすじ", args: { view: "syn" } };
export const TextCards: Story = { name: "カード", args: { view: "card" } };
export const Table: Story = { name: "表", args: { view: "table" } };
