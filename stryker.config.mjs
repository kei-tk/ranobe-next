// @ts-check
// ミューテーションテスト (Stryker)。コードを少しずつ壊した「変異体」を作り、単体テストが失敗して気づけるかを調べる。
// 気づけなかった変異 (Survived) は、テストが確かめていない振る舞い。npm run test:mutation で流し、
// 結果は reports/mutation/index.html で、どの行をどう変えたら通ってしまったかを見られる
/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
const config = {
  testRunner: "vitest",
  // Storybook のテスト (ブラウザで動く) は含めず、単体テストだけで調べる
  vitest: { configFile: "vitest.unit.config.mts" },
  // 型が合わなくなる変異は、実際には書けないコードなので数えない
  checkers: ["typescript"],
  tsconfigFile: "tsconfig.json",
  typescriptChecker: { prioritizePerformanceOverAccuracy: true },
  // 変異を入れる対象。テストのないファイルも入れて、単体テストが届いていない場所も見えるようにする
  mutate: [
    "src/**/*.{ts,tsx}",
    "!src/**/*.test.{ts,tsx}",
    "!src/test/**",
    // shadcn/ui から写した部品 (自分では書いていない)
    "!src/components/ui/**",
    // Storybook のストーリーと、ストーリー用のモック
    "!src/**/*.stories.{ts,tsx}",
    "!src/**/__mocks__/**",
  ],
  // 作業用のコピーに含めないもの (ビルドの生成物など)
  ignorePatterns: [".next*", "test-results", "playwright-report", "reports", "supabase/.temp", "design"],
  // 変異ごとに、その行を通るテストだけを流す
  coverageAnalysis: "perTest",
  reporters: ["clear-text", "progress", "html"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  thresholds: { high: 80, low: 60, break: null },
};

export default config;
