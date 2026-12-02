import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, waitFor } from "storybook/test";

import { HeaderSearch } from "./header-search";

// ヘッダーの検索欄。入力が 300ms 止まったら、さがすの URL の q を書き換える
const meta = {
  title: "共通/ヘッダーの検索欄",
  component: HeaderSearch,
  decorators: [(Story) => <div className="w-[320px]">{Story()}</div>],
} satisfies Meta<typeof HeaderSearch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FromHome: Story = {
  name: "ホームで入力する",
  parameters: { nextjs: { navigation: { pathname: "/" } } },
  play: async ({ canvas, step }) => {
    const input = canvas.getByRole("searchbox", { name: "タイトル・著者名・タグで検索" });

    await step("打っている間は移動しない", async () => {
      await userEvent.type(input, "魔法");
      await expect(getRouter().push).not.toHaveBeenCalled();
    });

    await step("手を止めると、入力した語でさがす画面に移る", async () => {
      await waitFor(() => expect(getRouter().push).toHaveBeenCalledWith(`/search?${new URLSearchParams({ q: "魔法" })}`));
    });
  },
};

export const OnSearchPage: Story = {
  name: "さがす画面で入力する",
  parameters: { nextjs: { navigation: { pathname: "/search", query: { genre: "恋愛", offset: "48" } } } },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole("searchbox"), "学園{Enter}");

    // Enter ならすぐ送る。選んでいるタグは残し、読み進めた位置 (offset) は捨てる。履歴は増やさず、スクロールもしない
    await expect(getRouter().replace).toHaveBeenCalledWith(`/search?${new URLSearchParams({ genre: "恋愛", q: "学園" })}`, {
      scroll: false,
    });
  },
};

export const Filled: Story = {
  name: "検索語が入っている",
  parameters: { nextjs: { navigation: { pathname: "/search", query: { q: "星降る街" } } } },
  play: async ({ canvas }) => {
    // URL の検索語を入力欄に出す (戻るボタンで戻ったときも)
    await expect(canvas.getByRole("searchbox")).toHaveValue("星降る街");
  },
};
