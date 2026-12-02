// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const { push, refresh, setFavorite, setRead, toastError } = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  setFavorite: vi.fn(),
  setRead: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("@/features/user/library", () => ({ setFavorite, setRead }));
vi.mock("sonner", () => ({ toast: { error: toastError } }));

import { LibraryActions } from "./library-actions";

const ID = "1df1ad26-cf8e-4f4a-a747-2f85e4cec8d5";
const LOGGED_IN = { loggedIn: true, favorite: false, read: false };

// 保存の完了 (成功・失敗) を、テストの好きなときに起こせるようにする
const unfinished: PromiseWithResolvers<boolean>[] = [];
function pendingSave() {
  const save = Promise.withResolvers<boolean>();
  unfinished.push(save);
  setFavorite.mockReturnValue(save.promise);
  return save;
}

// React は進行中の非同期のトランジションをまとめて扱うので、保存の途中のまま終わったテストがあると、
// 次のテストのトランジションも終わらなくなる。テストの間で影響しないよう、毎回必ず完了させる
afterEach(async () => {
  await act(async () => unfinished.splice(0).forEach((save) => save.resolve(false)));
});

// 準備: ログイン中の画面で「お気に入りに追加」を押し、保存の途中の状態にする
async function clickFavoriteWhileSaving() {
  const save = pendingSave();
  render(<LibraryActions seriesId={ID} initial={LOGGED_IN} />);
  await userEvent.click(screen.getByRole("button", { name: "お気に入りに追加" }));
  return save;
}

describe("LibraryActions", () => {
  it("未ログインで押すと、戻り先を付けてログイン画面へ移る", async () => {
    render(<LibraryActions seriesId={ID} initial={{ loggedIn: false, favorite: false, read: false }} />);

    await userEvent.click(screen.getByRole("button", { name: "お気に入りに追加" }));

    expect(push).toHaveBeenCalledWith(`/auth?next=${encodeURIComponent(`/series/${ID}`)}`);
  });

  it("未ログインで押しても保存しない", async () => {
    render(<LibraryActions seriesId={ID} initial={{ loggedIn: false, favorite: false, read: false }} />);

    await userEvent.click(screen.getByRole("button", { name: "お気に入りに追加" }));

    expect(setFavorite).not.toHaveBeenCalled();
  });

  it("押すと、保存の完了を待たずに「お気に入り済み」に変わる", async () => {
    pendingSave();
    render(<LibraryActions seriesId={ID} initial={LOGGED_IN} />);

    await userEvent.click(screen.getByRole("button", { name: "お気に入りに追加" }));

    expect(screen.getByRole("button", { name: "お気に入り済み" })).toHaveAttribute("aria-pressed", "true");
  });

  it("押すと、作品の ID と新しい状態で保存する", async () => {
    pendingSave();
    render(<LibraryActions seriesId={ID} initial={LOGGED_IN} />);

    await userEvent.click(screen.getByRole("button", { name: "お気に入りに追加" }));

    expect(setFavorite).toHaveBeenCalledWith(ID, true);
  });

  it("保存が終わるまで、どちらのボタンも押せない", async () => {
    await clickFavoriteWhileSaving();

    const buttons = screen.getAllByRole("button");

    expect(buttons.map((b) => (b as HTMLButtonElement).disabled)).toEqual([true, true]);
  });

  it("保存が終わったら、画面のデータを取り直す", async () => {
    const save = await clickFavoriteWhileSaving();

    await act(async () => save.resolve(true));

    expect(refresh).toHaveBeenCalled();
  });

  it("保存に失敗したら、トーストで知らせる", async () => {
    const save = await clickFavoriteWhileSaving();

    await act(async () => save.reject(new Error("保存できませんでした")));

    expect(toastError).toHaveBeenCalledWith("保存できませんでした。時間をおいてもう一度お試しください");
  });

  it("保存に失敗したら、表示を押す前に戻す", async () => {
    const save = await clickFavoriteWhileSaving();

    await act(async () => save.reject(new Error("保存できませんでした")));

    expect(screen.getByRole("button", { name: "お気に入りに追加" })).toBeEnabled();
  });

  it("読了していなければ「読み終わった」を、押されていない状態で出す", () => {
    render(<LibraryActions seriesId={ID} initial={LOGGED_IN} />);

    expect(screen.getByRole("button", { name: "読み終わった" })).toHaveAttribute("aria-pressed", "false");
  });

  it("登録済みのものを押すと解除する (読了)", async () => {
    setRead.mockResolvedValue(false);
    render(<LibraryActions seriesId={ID} initial={{ ...LOGGED_IN, read: true }} />);

    await userEvent.click(screen.getByRole("button", { name: "読了済み" }));

    expect(setRead).toHaveBeenCalledWith(ID, false);
  });
});
