import type { Metadata, Viewport } from "next";
import { Archivo, Noto_Sans_JP } from "next/font/google";

import { SiteHeader } from "@/components/layout/site-header";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { SESSION_HINT_SCRIPT } from "@/lib/session-hint";

import "./globals.css";

// 欧文は Archivo、和文は Noto Sans JP (デザインシステムの指定)
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
// 和文は字数が多いので、先読みはしない (使う文字の分だけブラウザが取りに行く)
const notoSansJp = Noto_Sans_JP({ subsets: ["latin"], variable: "--font-noto-sans-jp", preload: false });

export const metadata: Metadata = {
  title: { default: "ラノベ書庫", template: "%s | ラノベ書庫" },
  description: "ジャンルや雰囲気から、次に読むライトノベルを探す",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f2f2" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1918" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes が描画前に class="dark" を付けるので、そのずれの警告を抑える
    // (描画前のスクリプトが付ける data-session も同じ)
    // scroll-pt-*: Tab で進んだ部品が、固定のヘッダーの裏に隠れないようにする。ヘッダーは幅が狭いと折り返して高くなるので、
    // 幅ごとの高さ (〜639px: 154px / 〜1023px: 110px / それ以上: 62px) に、枠の上に出す案内 (SkipGroup、32px) の分を足して空ける
    <html
      lang="ja"
      suppressHydrationWarning
      className={`${archivo.variable} ${notoSansJp.variable} h-full scroll-pt-48 antialiased sm:scroll-pt-40 lg:scroll-pt-28`}
    >
      <head>
        {/* ログイン中かどうかで変わる部分 (ホームのあなたへのおすすめ) を、サーバーの確認を待たずに最初の描画から出し分ける */}
        <script dangerouslySetInnerHTML={{ __html: SESSION_HINT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <SiteHeader />
          <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-8 pb-24 sm:px-6">{children}</main>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
