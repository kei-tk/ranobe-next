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

export const BackToTop: Story = {
  name: "ページの先頭へ戻る (フォーカスが来たとき)",
  play: async ({ canvas, userEvent }) => {
    const [before, after] = canvas.getAllByRole("link", { name: "ページの先頭へ戻る" });
    const rows = canvas.getByRole("list");
    const top = rows.getBoundingClientRect().top;
    // ふだんは 1px に縮めて見えなくしてある
    await expect(before.offsetWidth).toBe(1);

    // 表の前: カレンダーに着いて最初の Tab で現れる。重ねて出すので、表の位置は変わらない
    await userEvent.tab();
    await expect(before).toHaveFocus();
    await expect(before.offsetWidth).toBeGreaterThan(100);
    await expect(rows.getBoundingClientRect().top).toBe(top);

    // 表の後ろ: 最後の作品の次の Tab で現れる
    const works = within(rows).getAllByRole("link");
    works[works.length - 1].focus();
    await userEvent.tab();
    await expect(after).toHaveFocus();
    await expect(after.offsetWidth).toBeGreaterThan(100);
  },
};

export const Skeleton: Story = {
  name: "読み込み中",
  render: () => <ReleaseCalendarSkeleton />,
};
