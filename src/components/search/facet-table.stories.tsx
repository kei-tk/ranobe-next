import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect } from "storybook/test";

import { parseSearchState, searchHref, type SearchState } from "@/features/search/params";
import { ALL_TAGS, COUNTS_FOR_MAGIC } from "@/test/story-data";

import { FacetTable, FacetTableSkeleton } from "./facet-table";
import { SearchNavigation } from "./search-navigation";

// 画面と同じく、今の条件は SearchNavigation から渡す
function FacetTableOn({ state, ...props }: { state: SearchState } & ComponentProps<typeof FacetTable>) {
  return (
    <SearchNavigation state={state}>
      <FacetTable {...props} />
    </SearchNavigation>
  );
}

// さがすの、タグで絞り込む表 (docs/ui-design.md §3.2)
const meta = {
  title: "さがす/タグの表",
  component: FacetTableOn,
  args: { state: parseSearchState({}), counts: ALL_TAGS, allTags: ALL_TAGS },
  decorators: [(Story) => <div className="w-[1000px]">{Story()}</div>],
} satisfies Meta<typeof FacetTableOn>;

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

export const Press: Story = {
  name: "タグを押す (応答を待たずに選択中)",
  play: async ({ canvas, userEvent }) => {
    // Storybook の偽のルーターは画面を移さないので、押したあとの見た目は応答を待たずに出したもの
    await userEvent.click(canvas.getByRole("link", { name: "恋愛 760" }));

    await expect(canvas.getByRole("link", { name: "恋愛 760 選択中" })).toBeVisible();
    await expect(canvas.getByText("1件選択")).toBeVisible();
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

// 本物のサブジャンルは 900 近くある。ここでは 120 個にして、枠の中だけが縦にスクロールすることを確かめる
const MANY_SUB_GENRES = Array.from({ length: 120 }, (_, i) => ({ category: "sub_genre", tag: `サブジャンル${i + 1}`, n: 500 - i }));

// jsdom では CSS が効かないので確かめられない「高さが決まっていて、中だけがスクロールする」を、本物のブラウザで確かめる
export const ManySubGenres: Story = {
  name: "サブジャンルが多い (枠の中を縦にスクロール)",
  args: { counts: null, allTags: [...ALL_TAGS.filter((t) => t.category !== "sub_genre"), ...MANY_SUB_GENRES] },
  play: async ({ canvas }) => {
    const box = canvas.getByRole("region", { name: "サブジャンルのタグ一覧" });
    // 枠の高さは 220px までで、入りきらない分は枠の中に隠れる
    await expect(box.clientHeight).toBeLessThanOrEqual(220);
    await expect(box.scrollHeight).toBeGreaterThan(box.clientHeight);

    // キーボードでもスクロールできるよう、枠そのものにフォーカスが当たる
    // (矢印キーでのスクロールはブラウザの動きで、userEvent の合成のキー入力では起きないので確かめない)
    box.focus();
    await expect(box).toHaveFocus();
  },
};

export const SkipRows: Story = {
  name: "行ごとに Tab 1回で飛ばす",
  play: async ({ canvas, userEvent }) => {
    const box = canvas.getByRole("region", { name: "サブジャンルのタグ一覧" });
    const top = box.getBoundingClientRect().top;
    const hint = (name: string) => canvas.queryByText((_, el) => el?.textContent === `${name}のタグ: Enter で中に入る`);

    // タグには止まらず、行の枠に1回ずつ止まる。止まった行には、入り方を枠の上に出す
    for (const name of ["ジャンル", "雰囲気", "サブジャンル"]) {
      await userEvent.tab();
      const group = canvas.getByRole("link", { name: `${name}のタグ。Enter で中に入る` });
      await expect(group).toHaveFocus();
      await expect(hint(name)).toBeVisible();
      // 行の周りにフォーカスの枠を出す
      await expect(getComputedStyle(group).outlineStyle).toBe("solid");
    }
    // 案内は重ねて出すので、タグの位置は変わらない
    await expect(box.getBoundingClientRect().top).toBe(top);

    // Enter で中に入ると、戻り方 (Esc) を出す
    await userEvent.keyboard("{Enter}");
    await expect(box).toHaveFocus();
    await expect(canvas.getByText((_, el) => el?.textContent === "サブジャンルのタグ: Esc で外に出る")).toBeVisible();
  },
};

export const Skeleton: Story = {
  name: "読み込み中",
  render: () => <FacetTableSkeleton />,
};
