import { withThemeByClassName } from "@storybook/addon-themes";
import type { Preview } from "@storybook/nextjs-vite";
import { Archivo, Noto_Sans_JP } from "next/font/google";
import { sb } from "storybook/test";

import "../src/app/globals.css";

// Server Action は Storybook では動かせない (サーバーが無い) ので、同じ場所の __mocks__/ の偽物に差し替える。
// ストーリーの中で mocked(signIn).mockResolvedValue(...) のように返す値を決める
sb.mock(import("../src/features/user/auth-actions.ts"));
sb.mock(import("../src/features/user/library.ts"));

// フォントと言語はアプリ (src/app/layout.tsx) と同じにする
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
const notoSansJp = Noto_Sans_JP({ subsets: ["latin"], variable: "--font-noto-sans-jp", preload: false });
document.documentElement.classList.add(archivo.variable, notoSansJp.variable, "antialiased");
document.documentElement.lang = "ja";

const preview: Preview = {
  parameters: {
    // App Router の next/navigation (useRouter など) を、Storybook の偽物に差し替える
    nextjs: { appDirectory: true },
    layout: "padded",
    // アクセシビリティの違反は、テストの失敗にする ('todo' にすると画面に出すだけ)
    a11y: { test: "error" },
  },
  decorators: [
    // globals.css の .dark (next-themes と同じ) を <html> に付け外しする
    withThemeByClassName({ themes: { light: "", dark: "dark" }, defaultTheme: "light" }),
    // 見た目の比較で撮る範囲 (.storybook/visual.setup.ts)
    (Story) => (
      <div data-story-root>
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
};

export default preview;
