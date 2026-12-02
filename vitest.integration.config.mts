import { defineConfig } from "vitest/config";

import { localSupabase } from "./tests/local-supabase";
import { alias } from "./vitest.unit.config.mjs";

// 結合テスト。ローカルの Supabase (Docker) に、本物と同じ構造と架空の作品データ (supabase/seed.sql) を入れて、
// アプリのコード → Supabase → SQL の関数・RLS までを通して確かめる。
// 先に npm run db:start、データを入れ直すときは npm run db:reset

const local = localSupabase();

export default defineConfig({
  resolve: { alias },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    setupFiles: ["./tests/integration/setup.ts"],
    env: {
      NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
      // テスト用のユーザーを作る・消すときだけ使う
      LOCAL_SUPABASE_SECRET_KEY: local.SECRET_KEY,
    },
    // 通信を挟むので、単体テストより長めに待つ
    testTimeout: 15_000,
    hookTimeout: 30_000,
    restoreMocks: true,
  },
});
