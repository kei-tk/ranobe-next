import { randomUUID } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

// 画面の移動は Next.js の役目なので、ここでは呼ばれたことだけを記録する
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { signIn, signOut, signUp } from "@/features/user/auth-actions";
import { getCurrentUser } from "@/lib/supabase/server";

import { adminClient, createTestUser, deleteTestUsers, signInAs, testEmail } from "./support/users";

function form(values: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

const newAccount = () => ({ email: testEmail(), password: randomUUID() });

afterEach(async () => {
  await deleteTestUsers();
});

describe("登録 (signUp)", () => {
  // ローカルの Supabase はメールの確認を切っている (supabase/config.toml の enable_confirmations)
  it("メールの確認がなければ、登録するとそのままログインした状態になる", async () => {
    const account = newAccount();

    await signUp({}, form({ ...account, displayName: "星読み" }));

    expect(await getCurrentUser()).toMatchObject({ email: account.email, displayName: "星読み" });
  });

  it("登録すると、表示名がプロフィールに入る (handle_new_user トリガー)", async () => {
    const account = newAccount();

    await signUp({}, form({ ...account, displayName: "星読み" }));

    const user = await getCurrentUser();
    const { data } = await adminClient().from("profiles").select("display_name").eq("id", user!.id).single();
    expect(data).toEqual({ display_name: "星読み" });
  });

  it("登録済みのメールアドレスでは登録できない", async () => {
    const existing = await createTestUser();

    const state = await signUp({}, form({ email: existing.email, password: randomUUID() }));

    expect(state).toEqual({ error: "登録できませんでした。時間をおいてもう一度お試しください", email: existing.email });
  });
});

describe("ログイン・ログアウト (signIn / signOut)", () => {
  it("正しいパスワードでログインできる", async () => {
    const user = await createTestUser();

    await signIn({}, form({ email: user.email, password: user.password }));

    expect((await getCurrentUser())?.id).toBe(user.id);
  });

  it("パスワードが違うと、どちらが違うかは言わずに断る", async () => {
    const user = await createTestUser();

    const state = await signIn({}, form({ email: user.email, password: "wrong-password" }));

    expect(state).toEqual({ error: "メールアドレスかパスワードが正しくありません", email: user.email });
  });

  it("パスワードが違うと、ログインした状態にならない", async () => {
    const user = await createTestUser();

    await signIn({}, form({ email: user.email, password: "wrong-password" }));

    expect(await getCurrentUser()).toBeNull();
  });

  it("ログアウトすると、ログインしていない状態に戻る", async () => {
    const user = await createTestUser();
    await signInAs(user);

    await signOut();

    expect(await getCurrentUser()).toBeNull();
  });
});
