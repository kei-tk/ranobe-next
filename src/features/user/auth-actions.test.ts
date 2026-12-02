import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase と Next.js の移動はモックにする。本物の redirect は例外で処理を止めるが、ここでは呼ばれた先だけを記録する
const { auth, redirect } = vi.hoisted(() => ({
  auth: { signInWithPassword: vi.fn(), signUp: vi.fn(), signOut: vi.fn() },
  redirect: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));

import { signIn, signOut, signUp } from "./auth-actions";

// フォームの送信内容を組み立てる (テストの判定には関わらない準備だけ)
function form(values: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

const OK = { email: "reader@example.com", password: "password" };

beforeEach(() => {
  auth.signInWithPassword.mockResolvedValue({ error: null });
  auth.signUp.mockResolvedValue({ data: { session: {} }, error: null });
  auth.signOut.mockResolvedValue({ error: null });
});

describe("signIn", () => {
  it.each([
    [{ ...OK, email: "not-an-email" }, "メールアドレスの形式が正しくありません"],
    [{ ...OK, password: "1234567" }, "パスワードは8文字以上にしてください"], // 境界値: 7文字
  ])("入力 %o はエラー「%s」を返す", async (values, message) => {
    const state = await signIn({}, form(values));

    expect(state).toEqual({ error: message, email: values.email });
  });

  it("入力に誤りがあれば Supabase に送らない", async () => {
    await signIn({}, form({ ...OK, password: "short" }));

    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("8文字のパスワードなら、入力した内容でログインする", async () => {
    await signIn({}, form({ email: OK.email, password: "12345678" }));

    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: OK.email, password: "12345678" });
  });

  it("ログインに失敗したら、どちらが間違っているかは教えない", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });

    const state = await signIn({}, form(OK));

    expect(state).toEqual({ error: "メールアドレスかパスワードが正しくありません", email: OK.email });
  });

  it("ログインに失敗したら移動しない", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });

    await signIn({}, form(OK));

    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    ["/series/abc?tab=1", "/series/abc?tab=1"],
    ["/account#reads", "/account#reads"],
  ])("成功したら、サイトの中の戻り先 %o へ移る", async (next, expected) => {
    await signIn({}, form({ ...OK, next }));

    expect(redirect).toHaveBeenCalledWith(expected);
  });

  // 外のサイトへ飛ばされる戻り先 (オープンリダイレクト) は、すべてトップに戻す
  it.each([
    ["//evil.example.com"],
    // パス付き: ホストだけを外して "/phish" に移すのではなく、トップに戻す
    ["//evil.example.com/phish"],
    ["/\\evil.example.com/phish"],
    ["/\\evil.example.com"], // ブラウザは \ を / と読む
    ["/\t/evil.example.com"], // ブラウザは途中のタブ・改行を消す
    ["https://evil.example.com"],
    ["javascript:alert(1)"],
    ["series/abc"],
    [""],
  ])("サイトの外を指す戻り先 %o はトップに戻す", async (next) => {
    await signIn({}, form({ ...OK, next }));

    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("戻り先がなければトップに戻す", async () => {
    await signIn({}, form(OK));

    expect(redirect).toHaveBeenCalledWith("/");
  });
});

describe("signUp", () => {
  it("表示名が41文字ならエラーを返し、登録しない", async () => {
    const state = await signUp({}, form({ ...OK, displayName: "あ".repeat(41) }));

    expect(state).toEqual({ error: "表示名は40文字以内にしてください", email: OK.email });
  });

  it.each([
    ["前後の空白を取って渡す", "  読書家  ", { display_name: "読書家" }],
    ["40文字ちょうどなら受け付ける", "あ".repeat(40), { display_name: "あ".repeat(40) }], // 境界値
    ["空なら渡さない", "", undefined],
  ])("表示名: %s", async (_, displayName, data) => {
    await signUp({}, form({ ...OK, displayName }));

    expect(auth.signUp).toHaveBeenCalledWith({ ...OK, options: { data } });
  });

  it("登録に失敗したら、理由を出さずに共通の文を返す", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: { message: "User already registered" } });

    const state = await signUp({}, form(OK));

    expect(state).toEqual({ error: "登録できませんでした。時間をおいてもう一度お試しください", email: OK.email });
  });

  it("メールの確認が必要なとき (セッションがまだ無い) は、確認メールの案内を返す", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });

    const state = await signUp({}, form(OK));

    expect(state).toEqual({
      message: "確認メールを送りました。メールのリンクを開いてから、ログインしてください",
      email: OK.email,
    });
  });

  it.each([
    ["/account", "/account"],
    ["//evil.example.com", "/"],
  ])("すぐにログインできたら、戻り先 %o を確かめて %o へ移る", async (next, expected) => {
    await signUp({}, form({ ...OK, next }));

    expect(redirect).toHaveBeenCalledWith(expected);
  });
});

describe("signOut", () => {
  it("ログアウトする", async () => {
    await signOut();

    expect(auth.signOut).toHaveBeenCalled();
  });

  it("ログアウトしたらトップに戻る", async () => {
    await signOut();

    expect(redirect).toHaveBeenCalledWith("/");
  });
});
