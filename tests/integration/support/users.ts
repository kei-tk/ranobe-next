import { randomUUID } from "node:crypto";

import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

import { createClient as createAppClient } from "@/lib/supabase/server";

import { clearCookies } from "./cookies";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

// ローカルの Supabase の管理用クライアント。テスト用のユーザーを作る・消すときだけ使う
const admin = createSupabaseClient(url, process.env.LOCAL_SUPABASE_SECRET_KEY!, noSession);

export type TestUser = { id: string; email: string; password: string };

// テストファイルごとに別のドメインのメールアドレスを使う。ファイルは並行して流れるので、
// 後片付けで消すのを、このファイルが作ったユーザーだけにするため
const domain = `${randomUUID().slice(0, 8)}.example.test`;

export function testEmail() {
  return `reader-${randomUUID()}@${domain}`;
}

export async function createTestUser(displayName?: string): Promise<TestUser> {
  const email = testEmail();
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: displayName ? { display_name: displayName } : undefined,
  });
  if (error) throw error;
  return { id: data.user.id, email, password };
}

// このファイルで作ったユーザー (登録の画面から作られたものも含む) を消す。
// お気に入り・読了・プロフィールも、外部キーの ON DELETE CASCADE で一緒に消える
export async function deleteTestUsers() {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const mine = data.users.filter((u) => u.email?.endsWith(`@${domain}`));
  await Promise.all(mine.map((u) => admin.auth.admin.deleteUser(u.id)));
}

// アプリのサーバー側 (Cookie のセッション) で、この人がログインしている状態にする
export async function signInAs(user: TestUser) {
  clearCookies();
  const supabase = await createAppClient();
  const { error } = await supabase.auth.signInWithPassword({ email: user.email, password: user.password });
  if (error) throw error;
}

// アプリを通さず、ブラウザから直接 DB を読み書きする人。RLS がどこまで許すかを確かめるのに使う
export async function browserOf(user: TestUser | null): Promise<SupabaseClient> {
  const client = createSupabaseClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, noSession);
  if (user) {
    const { error } = await client.auth.signInWithPassword({ email: user.email, password: user.password });
    if (error) throw error;
  }
  return client;
}

// DB の中を直接確かめるとき (RLS を通さない)
export function adminClient() {
  return admin;
}
