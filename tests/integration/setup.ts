import { afterEach, vi } from "vitest";

import { clearCookies } from "./support/cookies";

// Next.js の外で動かすための差し替え。DB との通信は本物のまま。
// - キャッシュ ('use cache' の印付け) は使わない
// - Cookie は、ブラウザの代わりにテストの中の置き場 (support/cookies.ts) に持つ
// - connection() は「ここからはリクエストごとの処理」という Next.js への合図なので、何もしなくてよい
vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));
vi.mock("next/headers", () => import("./support/cookies"));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

// ログインの状態を次のテストに持ち越さない
afterEach(() => {
  clearCookies();
});
