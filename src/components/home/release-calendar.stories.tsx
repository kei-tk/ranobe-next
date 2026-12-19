import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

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

export const SkipGroup: Story = {
  name: "Tab 1回で飛ばす・Enter で入る・Esc で戻る",
  play: async ({ canvas, userEvent }) => {
    const parent = canvas.getByRole("link", { name: "新刊カレンダー。Enter で中に入る" });
    const works = within(canvas.getByRole("list")).getAllByRole("link");

    // 作品には止まらず、表の枠に止まる
    await userEvent.tab();
    await expect(parent).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    await expect(works[0]).toHaveFocus();
    await userEvent.tab();
    await expect(works[1]).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await expect(parent).toHaveFocus();
  },
};

export const Skeleton: Story = {
  name: "読み込み中",
  render: () => <ReleaseCalendarSkeleton />,
};
