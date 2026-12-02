import path from "node:path";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, type TestProjectInlineConfiguration } from "vitest/config";

// テストのまとめ役。単体テスト (vitest.unit.config.mts) と、Storybook のストーリーを本物のブラウザ (Chromium) で動かすテストを並べる。
//   npm test               単体テストだけ
//   npm run test:storybook ストーリーの描画・操作 (play)・アクセシビリティを、ライトとダークの両方で
//   npm run test:visual    上に加えて、見た目を基準の画像と比べる (Linux で流す。手元では npm run test:visual:docker)

// 見た目の比較は、文字の描き方が OS で変わるので、基準の画像は Linux (CI と Docker) で撮ったものだけを Git に入れる
const visual = process.env.VISUAL === "1";

function storybookProject(theme: "light" | "dark"): TestProjectInlineConfiguration {
  return {
    plugins: [
      storybookTest({
        configDir: path.join(import.meta.dirname, ".storybook"),
        storybookScript: "npm run storybook -- --no-open",
        // ツールバーのテーマを固定して、同じストーリーをライトとダークの両方で確かめる
        initialGlobals: { theme },
      }),
    ],
    test: {
      name: theme === "light" ? "storybook" : "storybook-dark",
      setupFiles: ["./.storybook/visual.setup.ts"],
      provide: { visual },
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(),
        instances: [{ browser: "chromium" }],
        expect: {
          toMatchScreenshot: {
            // 基準の画像は tests/visual/screenshots/<ファイル名>--<ストーリー名>--<テーマ>-<OS>.png に置く
            resolveScreenshotPath: ({ arg, ext, platform, root }) =>
              path.join(root, "tests/visual/screenshots", `${arg}-${platform}${ext}`),
            comparatorName: "pixelmatch",
            // 文字のにじみ程度の違い (0.1% 未満) は同じとみなす
            comparatorOptions: { threshold: 0.2, allowedMismatchedPixelRatio: 0.001 },
          },
        },
      },
    },
  };
}

export default defineConfig({
  test: {
    projects: ["./vitest.unit.config.mts", storybookProject("light"), storybookProject("dark")],
  },
});
