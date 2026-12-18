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
    const back = canvas.getByRole("link", { name: "ページの先頭へ戻る" });
    const rows = canvas.getByRole("list");
    // 行は枠の中でスクロールするので、位置は枠 (高さの決まった箱) の下端で比べる
    const frame = rows.closest("[data-slot=scroll-area]")!;
    const bottom = frame.getBoundingClientRect().bottom;
    // ふだんは 1px に縮めて見えなくしてある
    await expect(back.offsetWidth).toBe(1);

    // 表の前には置かない: カレンダーに着いて最初の Tab は、そのまま最初の作品に進む
    const works = within(rows).getAllByRole("link");
    await userEvent.tab();
    await expect(works[0]).toHaveFocus();

    // 表の後ろ: 最後の作品の次の Tab で現れる。重ねて出すので、表の位置は変わらない
    works[works.length - 1].focus();
    await userEvent.tab();
    await expect(back).toHaveFocus();
    await expect(back.offsetWidth).toBeGreaterThan(100);
    await expect(frame.getBoundingClientRect().bottom).toBe(bottom);
  },
};

export const Skeleton: Story = {
  name: "読み込み中",
  render: () => <ReleaseCalendarSkeleton />,
};
