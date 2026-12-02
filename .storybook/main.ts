import type { StorybookConfig } from "@storybook/nextjs-vite";
import tailwindcss from "@tailwindcss/vite";

// Storybook (npm run storybook)。部品を状態ごとに「ストーリー」として並べ、本物のブラウザで見る・操作する・テストする。
// ストーリーは部品の隣に *.stories.tsx で置く。テストの流し方は vitest.config.mts を参照
const config: StorybookConfig = {
  framework: "@storybook/nextjs-vite",
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  addons: [
    "@storybook/addon-docs",
    // アクセシビリティの検査 (axe)。違反があればテストを失敗にする (preview.tsx の a11y.test)
    "@storybook/addon-a11y",
    // ツールバーでライト / ダークを切り替える
    "@storybook/addon-themes",
    // ストーリーを Vitest のテストとして流す (画面の左下のテストのボタンからも流せる)
    "@storybook/addon-vitest",
  ],
  // ストーリー用の書影 (外の画像に頼らず、見た目の比較を安定させる)
  staticDirs: ["./public"],
  async viteFinal(viteConfig) {
    // アプリは Turbopack で Tailwind を通しているが、Storybook は Vite で組み立てるので Vite 用のものを足す
    viteConfig.plugins = [...(viteConfig.plugins ?? []), tailwindcss()];
    // 初回にテストの途中で見つかる依存を先に組み立てておく。途中で組み直すと読み込み中のストーリーが落ちる
    viteConfig.optimizeDeps = {
      ...viteConfig.optimizeDeps,
      include: [...(viteConfig.optimizeDeps?.include ?? []), "class-variance-authority", "next-themes", "sonner"],
    };
    return viteConfig;
  },
};

export default config;
