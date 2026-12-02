import { randomUUID } from "node:crypto";

import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// ローカルの Supabase の管理用クライアント (playwright.config.ts が URL と鍵を渡す)
const admin = createClient(process.env.LOCAL_SUPABASE_URL!, process.env.LOCAL_SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export type TestUser = { email: string; password: string; displayName: string };

// ワーカー (テストを流すプロセス) ごとに別のドメインのメールアドレスを使う。
// ワーカーは並行して動くので、後片付けで消すのを、このワーカーが作ったユーザーだけにするため
const domain = `${randomUUID().slice(0, 8)}.example.test`;

export function newAccount(displayName = "星読み"): TestUser {
  return { email: `reader-${randomUUID()}@${domain}`, password: randomUUID(), displayName };
}

// 画面を通さずにユーザーを作る (ログインの画面を確かめるテスト用)
export async function createTestUser(): Promise<TestUser> {
  const account = newAccount();
  const { error } = await admin.auth.admin.createUser({
    email: account.email,
    password: account.password,
    email_confirm: true,
    user_metadata: { display_name: account.displayName },
  });
  if (error) throw error;
  return account;
}

// このワーカーが作ったユーザー (登録の画面から作ったものも含む) を消す
export async function deleteTestUsers() {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const mine = data.users.filter((u) => u.email?.endsWith(`@${domain}`));
  await Promise.all(mine.map((u) => admin.auth.admin.deleteUser(u.id)));
}

// ログインの画面で、メールアドレスとパスワードを入れてログインする
export async function logIn(page: Page, user: TestUser) {
  await page.getByLabel("メールアドレス").fill(user.email);
  await page.getByLabel("パスワード").fill(user.password);
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
}

// ヘッダーにユーザーの名前が出るまで待つ (ログインが終わった印)
export async function expectLoggedIn(page: Page, user: TestUser) {
  await expect(page.getByRole("banner").getByRole("link", { name: user.displayName })).toBeVisible();
}
