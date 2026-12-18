import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, userEvent } from "storybook/test";

import { signIn, signUp } from "@/features/user/auth-actions";

import { AuthForm, AuthFormSkeleton } from "./auth-form";

// ログイン / 新規登録のフォーム。Server Action (signIn / signUp) は偽物に差し替えてある (.storybook/preview.tsx)
const meta = {
  title: "ログイン/フォーム",
  component: AuthForm,
  args: { next: "/account" },
  decorators: [(Story) => <div className="flex w-[420px] flex-col gap-6">{Story()}</div>],
} satisfies Meta<typeof AuthForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SignIn: Story = {
  name: "ログイン",
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText("メールアドレス"), "reader@example.com");
    await userEvent.type(canvas.getByLabelText("パスワード"), "password123");

    await userEvent.click(canvas.getByRole("button", { name: "ログイン" }));

    // 入力した内容と、ログインのあとの戻り先を送る
    const sent = mocked(signIn).mock.calls[0][1];
    await expect(Object.fromEntries(sent)).toEqual({
      next: "/account",
      email: "reader@example.com",
      password: "password123",
    });
  },
};

export const SignInFailed: Story = {
  name: "ログインに失敗した",
  beforeEach: () => {
    mocked(signIn).mockResolvedValue({ error: "メールアドレスかパスワードが正しくありません", email: "reader@example.com" });
  },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText("メールアドレス"), "reader@example.com");
    await userEvent.type(canvas.getByLabelText("パスワード"), "wrong-password");

    await userEvent.click(canvas.getByRole("button", { name: "ログイン" }));

    // 理由は読み上げでも伝わるように alert で出し、入力したメールアドレスは残す
    await expect(await canvas.findByRole("alert")).toHaveTextContent("メールアドレスかパスワードが正しくありません");
    await expect(canvas.getByLabelText("メールアドレス")).toHaveValue("reader@example.com");
  },
};

export const Sending: Story = {
  name: "送信中",
  beforeEach: () => {
    // 返事を止めたまま送信中の表示を確かめ、次のストーリーに移るときに返す。
    // React は送信中の処理をまとめて待つので、返さないままだと次のストーリーの送信も終わらない
    let reply = () => {};
    mocked(signIn).mockReturnValue(new Promise((resolve) => (reply = () => resolve({}))));
    return () => reply();
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "ログイン" }));

    // 二重に送れないよう、返事が来るまでボタンを押せなくする
    await expect(await canvas.findByRole("button", { name: "送信中…" })).toBeDisabled();
  },
};

export const SignUp: Story = {
  name: "新規登録",
  beforeEach: () => {
    mocked(signUp).mockResolvedValue({
      message: "確認メールを送りました。メールのリンクを開いてから、ログインしてください",
      email: "new@example.com",
    });
  },
  play: async ({ canvas, step }) => {
    await step("タブで新規登録に切り替えると、表示名の欄が出る", async () => {
      await userEvent.click(canvas.getByRole("tab", { name: "新規登録" }));
      await expect(canvas.getByRole("tab", { name: "新規登録" })).toHaveAttribute("aria-selected", "true");
      await expect(canvas.getByLabelText("表示名 (任意)")).toBeVisible();
    });

    await step("登録すると、確認メールの案内を出す", async () => {
      await userEvent.type(canvas.getByLabelText("メールアドレス"), "new@example.com");
      await userEvent.type(canvas.getByLabelText(/パスワード/), "password123");
      await userEvent.click(canvas.getByRole("button", { name: "登録する" }));
      await expect(await canvas.findByRole("status")).toHaveTextContent("確認メールを送りました");
    });
  },
};

export const Skeleton: Story = {
  name: "読み込み中",
  render: () => <AuthFormSkeleton />,
  play: async ({ canvas }) => {
    // 戻り先を読み終えるまでは、入力欄もボタンも出さない (入力しても、差し替わるときに消えてしまうため)
    await expect(canvas.getByRole("status", { name: "読み込み中" })).toBeVisible();
    await expect(canvas.queryByRole("textbox")).toBeNull();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};
