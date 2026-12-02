import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase の SSR クライアントはモックにする。getClaims() でログイン状態を決め、
// トークンを更新した場合は、本物と同じく Cookie の書き戻し (setAll) を呼ぶ
type CookieAdapter = {
  getAll(): { name: string; value: string }[];
  setAll(
    cookies: { name: string; value: string; options: Record<string, unknown> }[],
    headers: Record<string, string>,
  ): void;
};
const { session } = vi.hoisted(() => ({
  session: {
    sub: undefined as string | undefined,
    refreshed: [] as { name: string; value: string; options: Record<string, unknown> }[],
    headers: {} as Record<string, string>,
    seenCookies: [] as { name: string; value: string }[],
  },
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, { cookies }: { cookies: CookieAdapter }) => ({
    auth: {
      getClaims: async () => {
        session.seenCookies = cookies.getAll();
        if (session.refreshed.length > 0) cookies.setAll(session.refreshed, session.headers);
        return { data: session.sub ? { claims: { sub: session.sub } } : null };
      },
    },
  }),
}));

import { updateSession } from "./proxy";

function request(path: string, cookie?: string) {
  return new NextRequest(`http://localhost:3000${path}`, cookie ? { headers: { cookie } } : undefined);
}

// Next.js がこの応答を受けて、ページの描画に進むかどうか
function passesThrough(response: Response) {
  return response.headers.get("x-middleware-next") === "1";
}

const TOKEN = { name: "sb-test-auth-token", value: "new-token", options: { path: "/", httpOnly: true } };

beforeEach(() => {
  session.sub = undefined;
  session.refreshed = [];
  session.headers = {};
  session.seenCookies = [];
});

describe("updateSession", () => {
  describe("ログインしていないとき", () => {
    it("マイページに来たら、ログイン画面に移し、戻り先を付ける", async () => {
      const response = await updateSession(request("/account"));

      expect(response.headers.get("location")).toBe("http://localhost:3000/auth?next=%2Faccount");
    });

    it("戻り先には、マイページの下のパスとクエリもそのまま入れる", async () => {
      const response = await updateSession(request("/account/reads?page=2"));

      expect(response.headers.get("location")).toBe(
        `http://localhost:3000/auth?next=${encodeURIComponent("/account/reads?page=2")}`,
      );
    });

    // 境界値: 名前の始まりが同じでも、別のページは守らない
    it.each([["/"], ["/accounts"], ["/series/abc"], ["/auth"]])("%s はそのまま通す", async (path) => {
      const response = await updateSession(request(path));

      expect(passesThrough(response)).toBe(true);
    });
  });

  describe("ログインしているとき", () => {
    it("マイページをそのまま通す", async () => {
      session.sub = "user-1";

      const response = await updateSession(request("/account"));

      expect(passesThrough(response)).toBe(true);
    });
  });

  it("ブラウザから来た Cookie を Supabase に渡す", async () => {
    await updateSession(request("/", "sb-test-auth-token=old-token"));

    expect(session.seenCookies).toEqual([{ name: "sb-test-auth-token", value: "old-token" }]);
  });

  describe("トークンを更新したとき", () => {
    beforeEach(() => {
      session.refreshed = [TOKEN];
      session.headers = { "cache-control": "private, no-cache, no-store, must-revalidate, max-age=0" };
    });

    it("新しいトークンを Cookie に書いて返す", async () => {
      session.sub = "user-1";

      const response = await updateSession(request("/account"));

      expect(response.cookies.get(TOKEN.name)).toMatchObject({ value: "new-token", path: "/", httpOnly: true });
    });

    it("認証の Cookie を含む応答を CDN にキャッシュさせないヘッダーを付ける", async () => {
      session.sub = "user-1";

      const response = await updateSession(request("/"));

      expect(response.headers.get("cache-control")).toBe("private, no-cache, no-store, must-revalidate, max-age=0");
    });

    // ページの描画 (Server Component) が、更新前の古いトークンを読まないようにする
    it("この後に描画するページにも、新しいトークンを渡す", async () => {
      session.sub = "user-1";

      const response = await updateSession(request("/", "sb-test-auth-token=old-token"));

      expect(response.headers.get("x-middleware-request-cookie")).toContain("sb-test-auth-token=new-token");
    });

    it("ログイン画面へ移すときも、新しいトークンの Cookie を渡す", async () => {
      const response = await updateSession(request("/account"));

      expect(response.cookies.get(TOKEN.name)).toMatchObject({ value: "new-token", path: "/", httpOnly: true });
    });
  });
});
