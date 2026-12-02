import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { CARDS } from "@/test/story-data";

import { ReleaseCalendar, ReleaseCalendarSkeleton } from "./release-calendar";

// ホームの新刊カレンダー (目録型の表。一覧の中だけをスクロールさせる)
const meta = {
  title: "ホーム/新刊カレンダー",
  component: ReleaseCalendar,
  args: { cards: CARDS },
  decorators: [(Story) => <div className="w-[1000px]">{Story()}</div>],
} satisfies Meta<typeof ReleaseCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "新刊カレンダー",
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText(`${args.cards.length}シリーズ`)).toBeVisible();
  },
};

export const Skeleton: Story = {
  name: "読み込み中",
  render: () => <ReleaseCalendarSkeleton />,
};
