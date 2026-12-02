# ranobeNext

ライトノベルを、ジャンルや雰囲気から探す「ラノベ書庫」の Next.js 版。
設計は [docs/](docs/) (要件定義・アーキテクチャ・画面設計) を参照。前のアプリから作り直して工夫した点は [docs/portfolio.md](docs/portfolio.md) にまとめてある。

- Next.js 16 (App Router、Cache Components) / React 19 / TypeScript
- Tailwind CSS v4 + shadcn/ui (Radix、Modernist デザインに合わせて書き換え済み)
- Supabase (Postgres + Auth)。DB のマイグレーションとデータパイプラインは元リポジトリ (`light-novel-finder`) で管理する

## はじめに

```bash
npm install
cp .env.example .env.local   # 値を入れる
npm run dev                  # http://localhost:3000
```

## よく使うコマンド

```bash
npm run lint         # ESLint (角丸・影のクラスも警告する)
npm run typecheck    # 型チェック (ルートの型 PageProps などを作ってから確かめる)
npm test             # 単体テスト (Vitest) を全件
npm run test:watch   # 変更したファイルに関係するテストだけを流し続ける
npm run test:integration  # 結合テスト (先に npm run db:start)
npm run test:e2e     # E2E テスト (先に npm run db:start。初回は npx playwright install chromium)
npm run storybook    # Storybook を開く (http://localhost:6006)
npm run test:storybook    # ストーリーの操作とアクセシビリティのテスト (ライト / ダーク)
npm run test:visual:docker  # 見た目の比較 (Docker の Linux で。基準を撮り直すときは -- --update)
npm run db:start     # ローカルの Supabase を Docker で起動する (止めるときは db:stop)
npm run db:reset     # ローカルの DB を作り直し、架空の作品データを入れ直す
npm run build        # 本番ビルド
```

## CI

[.github/workflows/ci.yml](.github/workflows/ci.yml)。main への push と PR のたびに、GitHub Actions で次のジョブを並べて流す (E2E は版ごとに 1 つずつ、計 5 ジョブ)。

| ジョブ | 中身 |
|---|---|
| lint・型チェック・単体テスト | `npm run lint` → `npm run typecheck` → `npm test` |
| Storybook | Playwright の Docker イメージの中で `npm run test:visual` (操作・アクセシビリティ・見た目の比較) |
| 結合テスト | ランナーの Docker でローカルの Supabase を起動して `npm run test:integration` |
| E2E (cover / nocover) | 同じくローカルの Supabase を起動し、書影あり/なしの版ごとにビルドして `npm run test:e2e` |

- 本番の Supabase には繋がないので、GitHub Secrets は要らない
- E2E が落ちたら、実行結果のページの Artifacts から `playwright-<版>` を落とし、`npx playwright show-report` やトレースで見返す
- 見た目の比較が落ちたら、Artifacts の `storybook-visual-diff` に基準・いまの見た目・差分の画像がある

## テスト

- テストはテスト対象の隣に `*.test.ts(x)` で置く。設定は [vitest.unit.config.mts](vitest.unit.config.mts)、共通の準備は [src/test/setup.ts](src/test/setup.ts)
- 既定は Node の環境。画面の部品のテストは、ファイルの先頭に `// @vitest-environment jsdom` を書き、Testing Library で操作する
- Supabase・`next/navigation`・`next/cache` はモックにする (本物の DB には繋がない)。async の Server Component とページは単体テストの対象外

### 結合テスト

- [tests/integration/](tests/integration/) に置く。アプリのコードから、ローカルの Supabase (Docker) の SQL の関数・RLS・認証までを通して確かめる。設定は [vitest.integration.config.mts](vitest.integration.config.mts)
- DB の構造は本番から書き出したもの ([supabase/migrations/](supabase/migrations/))、データは架空の作品 11 件 ([supabase/seed.sql](supabase/seed.sql))。テストはこのデータを前提にしているので、種データを変えたらテストも直す
- 本番の DB の構造を変えたら、`./scripts/dump-schema.sh` で書き出し直してから `npm run db:reset` する (接続文字列はダッシュボードの「Connect」→「Session pooler」)
- テストのたびに別のユーザーを作って消すので、ほかのテストのお気に入りとは混ざらない。Cookie は `next/headers` の代わりにテストの中で持つ

### E2E テスト

- [tests/e2e/](tests/e2e/) に置く。アプリをローカルの DB 向けにビルドして起動し (置き場所は `.next-e2e-*` で、開発用の `.next` は上書きしない)、本物のブラウザ (Chromium) で操作する。設定は [playwright.config.ts](playwright.config.ts)
- 確かめるのは、利用者の主な流れだけ (探す・詳細を見る・登録してお気に入りに入れる・ログイン/ログアウト)。細かい条件の違いは単体テストと結合テストで確かめる
- 書影なしの版は `E2E_VARIANT=nocover npm run test:e2e`
- 失敗したときは `test-results/` に画面と操作の記録が残る。`npx playwright show-trace <trace.zip>` で、1 操作ずつ見返せる

### Storybook

- 部品を状態ごとに「ストーリー」として [Storybook](https://storybook.js.org/) に並べる。部品の隣に `*.stories.tsx` で置く。設定は [.storybook/](.storybook/)、テストの流し方は [vitest.config.mts](vitest.config.mts)
- ストーリーは Vitest で本物のブラウザ (Chromium) のテストとして流れる。ライトとダークの 2 回流し、1 つのストーリーで次の 3 つを確かめる
  - **操作**: ストーリーの `play` に書いた操作と確かめ (押す・入力する・リンク先など)
  - **アクセシビリティ**: axe の検査。違反 (文字の濃さの差・ARIA の使い方など) があれば失敗にする
  - **見た目** (`VISUAL=1` のときだけ): 基準の画像 ([tests/visual/screenshots/](tests/visual/screenshots/)) と画素で比べる
- 見た目の基準は CI と同じ Linux で撮ったものだけを git に入れる (Mac とは文字の描き方が違い、比べると必ずずれる)。手元では `npm run test:visual:docker` で Docker の中で比べる。見た目を意図して変えたら `npm run test:visual:docker -- --update` で撮り直し、画像の差分を見てからコミットする
- Server Action (`signIn`・`setFavorite` など) は、同じ場所の `__mocks__/` の偽物に差し替えてある ([.storybook/preview.tsx](.storybook/preview.tsx))。ストーリーの中で `mocked(signIn).mockResolvedValue(...)` のように返す値を決める
- 作品のデータは架空のもの ([src/test/story-data.ts](src/test/story-data.ts))、書影は文字の無い図形の画像 ([.storybook/public/covers/](.storybook/public/covers/))
