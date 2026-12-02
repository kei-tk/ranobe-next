// next/headers の cookies() の代わり。ブラウザの Cookie のように、ログインのトークンをテストの間持っておく。
// アプリの createClient() (lib/supabase/server.ts) は、ここからセッションを読み、更新したトークンをここに書く
const jar = new Map<string, string>();

export async function cookies() {
  return {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string, options?: { maxAge?: number }) => {
      // ログアウトなどで消すときは、空の値か maxAge: 0 で書かれる
      if (value === "" || options?.maxAge === 0) jar.delete(name);
      else jar.set(name, value);
    },
  };
}

export function clearCookies() {
  jar.clear();
}
