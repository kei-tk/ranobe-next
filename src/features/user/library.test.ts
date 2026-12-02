import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase のクライアントの代わり。呼ばれた表・操作・条件を記録し、await すると「その表の結果」を返す
type Result = { data?: unknown; error: unknown };
function fakeSupabase(resultOf: (table: string) => Result = () => ({ error: null })) {
  const calls: { table: string; op: string; args: unknown[] }[] = [];
  const query = (table: string) => {
    const record = (op: string) => (...args: unknown[]) => (calls.push({ table, op, args }), q);
    const q = {
      select: record("select"),
      upsert: record("upsert"),
      delete: record("delete"),
      eq: record("eq"),
      maybeSingle: () => q,
      then: (resolve: (v: Result) => void) => resolve(resultOf(table)),
    };
    return q;
  };
  return { client: { from: query }, calls };
}

const { getCurrentUser, createClient } = vi.hoisted(() => ({ getCurrentUser: vi.fn(), createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ getCurrentUser, createClient }));

import { getLibraryStatus, setFavorite, setRead } from "./library";

const USER = { id: "user-1", email: "reader@example.com", displayName: "読書家" };
const ID = "1df1ad26-cf8e-4f4a-a747-2f85e4cec8d5";

beforeEach(() => {
  getCurrentUser.mockResolvedValue(USER);
});

describe("setFavorite / setRead", () => {
  it("未ログインなら失敗する", async () => {
    getCurrentUser.mockResolvedValue(null);

    const saving = setFavorite(ID, true);

    await expect(saving).rejects.toThrow("ログインが必要です");
  });

  it.each([
    ["未ログイン", null, ID],
    ["ID が UUID でない", USER, "../etc/passwd"],
  ])("%sなら DB に触れない", async (_, user, id) => {
    getCurrentUser.mockResolvedValue(user);

    await setFavorite(id, true).catch(() => undefined);

    expect(createClient).not.toHaveBeenCalled();
  });

  it("作品の ID が UUID でなければ失敗する", async () => {
    const saving = setFavorite("../etc/passwd", true);

    await expect(saving).rejects.toThrow();
  });

  it.each([
    [setFavorite, "favorite_series"],
    [setRead, "read_series"],
  ])("登録は自分の user_id で upsert する (%#: %s)", async (save, table) => {
    const { client, calls } = fakeSupabase();
    createClient.mockResolvedValue(client);

    await save(ID, true);

    expect(calls).toEqual([
      { table, op: "upsert", args: [{ user_id: USER.id, series_id: ID }, { onConflict: "user_id,series_id" }] },
    ]);
  });

  it("解除は、自分の user_id と作品の ID で絞って delete する", async () => {
    const { client, calls } = fakeSupabase();
    createClient.mockResolvedValue(client);

    await setRead(ID, false);

    // 絞り込みの順番は問わない (どちらの条件も付いていることだけを確かめる)
    expect(calls).toEqual(
      expect.arrayContaining([
        { table: "read_series", op: "delete", args: [] },
        { table: "read_series", op: "eq", args: ["user_id", USER.id] },
        { table: "read_series", op: "eq", args: ["series_id", ID] },
      ]),
    );
  });

  it.each([true, false])("保存できたら、保存した状態 (%s) を返す", async (on) => {
    createClient.mockResolvedValue(fakeSupabase().client);

    const saved = await setFavorite(ID, on);

    expect(saved).toBe(on);
  });

  it("DB でエラーになったら「保存できませんでした」で失敗する", async () => {
    createClient.mockResolvedValue(fakeSupabase(() => ({ error: { message: "permission denied" } })).client);

    const saving = setRead(ID, true);

    await expect(saving).rejects.toThrow("保存できませんでした");
  });
});

describe("getLibraryStatus", () => {
  it("未ログインなら、どちらも未登録として返す", async () => {
    getCurrentUser.mockResolvedValue(null);

    const status = await getLibraryStatus(ID);

    expect(status).toEqual({ loggedIn: false, favorite: false, read: false });
  });

  it("作品の ID が UUID でなければ、DB に問い合わせずに未登録として返す", async () => {
    const status = await getLibraryStatus("not-a-uuid");

    expect(status).toEqual({ loggedIn: true, favorite: false, read: false });
  });

  it("お気に入り・読了のどちらも、この作品の行だけを問い合わせる", async () => {
    const { client, calls } = fakeSupabase(() => ({ data: null, error: null }));
    createClient.mockResolvedValue(client);

    await getLibraryStatus(ID);

    expect(calls).toEqual(
      expect.arrayContaining([
        { table: "favorite_series", op: "eq", args: ["series_id", ID] },
        { table: "read_series", op: "eq", args: ["series_id", ID] },
      ]),
    );
  });

  it("お気に入り・読了の表に行があるかで状態を返す", async () => {
    const rows: Record<string, Result> = {
      favorite_series: { data: { series_id: ID }, error: null },
      read_series: { data: null, error: null },
    };
    createClient.mockResolvedValue(fakeSupabase((table) => rows[table]).client);

    const status = await getLibraryStatus(ID);

    expect(status).toEqual({ loggedIn: true, favorite: true, read: false });
  });
});
