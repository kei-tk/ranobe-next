import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// 単体テスト (Vitest)。npm test で全件、npm run test:watch で変更したファイルに関係するものだけを流す。
// 既定は Node の環境。画面の部品のテストは、ファイルの先頭に `// @vitest-environment jsdom` を書く。
// Storybook のテストと一緒に流すときは vitest.config.mts から読まれる (Stryker はこのファイルだけを使う)

// 結合テストの設定 (vitest.integration.config.mts) でも使う
export const alias = [
  { find: /^@\//, replacement: fileURLToPath(new URL("./src/", import.meta.url)) },
  // サーバー専用の印。本物は Server Component の外で import すると例外になるので、中身のないほうを使う
  { find: /^server-only$/, replacement: fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)) },
];

export default defineConfig({
  resolve: { alias },
  test: {
    name: "unit",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    // lib/env.ts は読み込んだ時点で公開値を検証するので、テスト用の値を入れておく (本物の Supabase には繋がない)
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
    },
    // テストごとにモック・差し替えた環境変数・グローバルを元に戻す
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
