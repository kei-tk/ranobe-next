import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, userEvent, waitFor } from "storybook/test";

import { Toaster } from "@/components/ui/sonner";
import { setFavorite, setRead } from "@/features/user/library";
import { SERIES } from "@/test/story-data";

import { LibraryActions } from "./library-actions";

// 作品詳細の「お気に入りに追加」「読み終わった」。保存 (Server Action) は偽物に差し替えてある (.storybook/preview.tsx)
const meta = {
  title: "作品/お気に入りと読了",
  component: LibraryActions,
  args: { seriesId: SERIES.series_id, initial: { loggedIn: true, favorite: false, read: false } },
} satisfies Meta<typeof LibraryActions>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NotYet: Story = {
  name: "まだ記録していない",
  play: async ({ canvas, args }) => {
    // 保存の返事を止めておき、返事の前の表示を確かめる
    let reply = () => {};
    mocked(setFavorite).mockReturnValue(new Promise((resolve) => (reply = () => resolve(true))));

    await userEvent.click(canvas.getByRole("button", { name: "お気に入りに追加" }));

    // 押したらすぐ表示を変え、保存が終わるまでは二重に押せない
    const favorite = await canvas.findByRole("button", { name: "お気に入り済み" });
    await expect(favorite).toHaveAttribute("aria-pressed", "true");
    await expect(favorite).toBeDisabled();
    await expect(setFavorite).toHaveBeenCalledWith(args.seriesId, true);

    // 保存してから画面のデータを読み直す (ここでは読み直しが偽物なので、表示は押す前に戻る)
    reply();
    await waitFor(() => expect(getRouter().refresh).toHaveBeenCalled());
    await waitFor(() => expect(canvas.getByRole("button", { name: "読み終わった" })).toBeEnabled());
  },
};

export const Recorded: Story = {
  name: "お気に入り・読了済み",
  args: { initial: { loggedIn: true, favorite: true, read: true } },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "読了済み" }));

    await expect(setRead).toHaveBeenCalledWith(args.seriesId, false);
  },
};

export const LoggedOut: Story = {
  name: "ログインしていない",
  args: { initial: { loggedIn: false, favorite: false, read: false } },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "お気に入りに追加" }));

    // 保存せずにログイン画面へ。ログインのあと、この作品に戻る
    await expect(setFavorite).not.toHaveBeenCalled();
    await expect(getRouter().push).toHaveBeenCalledWith(`/auth?next=${encodeURIComponent(`/series/${args.seriesId}`)}`);
  },
};

export const SaveFailed: Story = {
  name: "保存に失敗した",
  decorators: [
    (Story) => (
      <>
        <Story />
        <Toaster />
      </>
    ),
  ],
  beforeEach: () => {
    mocked(setFavorite).mockRejectedValue(new Error("network"));
  },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "お気に入りに追加" }));

    // 失敗を知らせ、押す前の表示に戻す
    const page = canvasElement.ownerDocument.body;
    await waitFor(() => expect(page).toHaveTextContent("保存できませんでした。時間をおいてもう一度お試しください"));
    await expect(await canvas.findByRole("button", { name: "お気に入りに追加" })).toHaveAttribute("aria-pressed", "false");
  },
};
