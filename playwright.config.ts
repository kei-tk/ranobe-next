import { defineConfig, devices } from "@playwright/test";

import { localSupabase } from "./tests/local-supabase";

// E2E テスト (Playwright)。アプリを本番と同じようにビルドして起動し、本物のブラウザで操作する。
// DB は結合テストと同じローカルの Supabase と架空の作品データ (先に npm run db:start)。
// 書影なしの版を確かめるときは E2E_VARIANT=nocover npm run test:e2e

const local = localSupabase();
const PORT = 3100;
const variant = process.env.E2E_VARIANT === "nocover" ? "nocover" : "cover";

// テストの中でユーザーを作る・消すときに使う (ワーカーはこの値を引き継ぐ)
process.env.LOCAL_SUPABASE_URL = local.API_URL;
process.env.LOCAL_SUPABASE_SECRET_KEY = local.SECRET_KEY;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // CI では test.only の消し忘れを失敗にする
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    // 失敗したときだけ、操作の記録 (npx playwright show-trace で見られる) と画面を残す
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // 主要ブラウザのエンジン 3 つで同じテストを流す (Chrome と Edge は Chromium、Safari は WebKit)。
  // 1 つだけ流すときは npm run test:e2e -- --project=firefox
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    // 古いビルドのまま確かめないよう、毎回ビルドし直す
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      // 開発用のビルド (.next) を上書きしないよう、置き場所を分ける
      NEXT_DIST_DIR: `.next-e2e-${variant}`,
      // .env.local (本番の Supabase) より、ここで渡した値が優先される
      NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
      NEXT_PUBLIC_UI_VARIANT: variant,
      REVALIDATE_SECRET: "e2e-only-revalidate-secret",
    },
  },
});
