# ranobeNext 画面設計書 (デザイン案 A「グリッド」準拠)

- 作成日: 2026-10-13 / 更新: 2026-10-15 (自然言語検索をやめ、「AIで探す」ボタンと AI 検索の画面を削除。似ているシリーズのルールを変更)
- 元にしたデザイン: claude.ai Design「ライトノベル検索アプリUIモックス」
  - 書き出したファイル: [`design/mock/`](../design/mock/) (`ラノベファインダー.dc.html` と、デザインシステム `_ds/modernist-*/styles.css`)
  - variant = **A：グリッド** を基本にする。ホームの新刊カレンダーだけ **案 B** の部品を使う
  - cardSize = 標準
- 値の出どころ: ライトモードのトークンと数値は、書き出したファイルからそのまま取った。**ダークモードの値はデザインにない**ので、同じデザインシステムの ramp (100〜900 の色の段階) から導き、コントラスト比を計算して決めた (§1.5)
- UI の実装: **shadcn/ui** (Radix + Tailwind CSS v4) の部品をコピーし、Modernist のルールに合わせて書き換える (§2)
- この文書はデザイン上の意図と値を記録する。初期案と現在の画面で動作が異なる点は [現行実装との差分](requirements.md#現行実装との差分)、2つの版の構成は §8 を参照。

---

## 1. デザイントークン (Modernist デザインシステム)

`design/mock/_ds/modernist-*/styles.css` の値を [`src/app/globals.css`](../src/app/globals.css) に置く。shadcn/ui の決まりに合わせて、`:root` (ライト) と `.dark` (ダーク) に CSS 変数を定義し、`@theme inline` で Tailwind のクラス (`bg-background` `text-primary` など) から参照できるようにする。

### 1.1 色 (ライト / ダーク)

| 役割 | shadcn の変数 | ライト (デザインの値) | ダーク (導いた値) | 使う場所 |
|---|---|---|---|---|
| 背景 | `--background` | `#f3f2f2` (bg) | `#1a1918` | ページ、ヘッダー |
| 面 | `--card` `--muted` `--input`の背景 | `#eae9e9` (surface) | `#262423` | 書影がないときの枠、入力欄、ログインを促すパネル |
| 文字 | `--foreground` | `#201e1d` (text) | `#f3f2f2` | 本文、見出し、セクション見出しの上の線、アバター |
| 朱色 (ブランド) | `--brand` (追加) / `--ring` | `#ec3013` | `#ec3013` (同じ) | **文字を載せない所**: ロゴの■、フォーカスリング、タグの枠線、マイページのタブの下線 |
| 朱色の面 | `--primary` | **`#dd2b0f`** (600) | **`#dd2b0f`** (同じ) | **文字を載せる面**: 主要ボタン、選択中のチップ、選択中のセグメント (§7-12 の案 B) |
| 朱色の面の hover / pressed | `--primary-hover` / `--primary-active` (追加) | `#ae1800` / `#7c1405` (700 / 800) | `#c42309` / `#ae1800` | 白い文字のコントラストを保つため、どちらのモードでも**暗い方**へずらす |
| 朱色の面の文字 | `--primary-foreground` | **`#ffffff`** | **`#ffffff`** | 朱色の面の上の文字 |
| 朱色の文字 | `--accent-text` (追加) | `#ae1800` (700) | `#ff563c` (500) | **背景の上に置く朱色の文字すべて**: 推薦理由、詳細のメタ情報、選択件数、「特装版あり」、今いるナビ、ghost ボタン (ログアウト・条件をリセット)、リンク、詳細ページのタグの文字 |
| 朱色の薄い面 | `--accent-tint` / `--accent-tint-foreground` (追加) | `#fff2ef` / `#7c1405` (100 / 800) | `#401d17` / `#ffc4b8` (朱色 18% / 300) | 選択中のタグ (`tag-accent`)、タグの hover |
| 太い区切り線・枠 | `--border` | 文字色の 40% | 文字色の 35% (`#666564` 相当) | 2px の区切り線、セグメントや入力欄の枠 |
| 表の行の線 | `--line` (追加) | `#d7d3d3` (neutral-300) | `#444141` (neutral-800) | 表やカレンダーの行の区切り (1px) |
| チップの枠 | `--chip-border` (追加) | `#bab6b6` (neutral-400) | `#605d5d` (neutral-700) | 選んでいないチップ |
| 控えめな文字 | `--muted-foreground` | `#605d5d` (neutral-700) | `#bab6b6` (neutral-400) | 著者名、件数、補足の見出し |
| さらに控えめな文字 | `--subtle-foreground` (追加) | `#6b6767` (neutral-600 の `#7d7979` は 3.85:1 で 4.5:1 に届かないため暗くした。背景 5.0:1 / カードの面 4.6:1) | `#9b9797` (neutral-500) | 発売日・巻数などの補足 |
| hover の面 | `--accent` (shadcn) | 文字色の 7% | 文字色の 7% | ボタン・行の hover。※ shadcn の `--accent` は「hover の面」のことで、デザインの「朱色 (accent)」ではない。名前が紛らわしいので、朱色は必ず `--primary` を使う |
| 書影の上の重ね | `--overlay` (追加) | `#201e1d` の 86% | `#201e1d` の 86% (同じ) | 書影ビューの hover。どちらのモードでも暗い面に明るい文字 |

### 1.2 文字

| 項目 | 値 |
|---|---|
| フォント | `"Archivo", "Noto Sans JP", sans-serif` (見出しも本文も同じ)。`next/font/google` で読み込み、shadcn の `--font-sans` に割り当てる |
| 見出しの太さ | 800 (`--font-heading-weight`)。ロゴは 900 |
| 本文 | 15px / 行間 1.55 |
| サイズ | ページタイトル (さがす・詳細) 34px / セクション見出し 26px (詳細の「似ているシリーズ」は 24px) / カードの作品名 14px 700 / 著者 12px / 補足 11px / ロゴ 19px |
| あらすじ | 15px / 行間 1.95 / 最大幅 38em |

### 1.3 余白・形

| 項目 | 値 |
|---|---|
| 角丸 | 0。shadcn の `--radius` を `0px` にする。どこも丸めない |
| 影 | 使わない。shadcn の部品に付いている `shadow-*` は外す |
| 余白の単位 | 4 / 8 / 12 / 16 / 24 / 32px (Tailwind の `1` `2` `3` `4` `6` `8` と同じ) |
| 本文の最大幅 | 1240px。左右の余白は 24px。`main` の上下の余白は 32px / 96px |
| セクションの間隔 | 56px (ホーム)、48px (詳細) |
| 書影の比率 | `aspect-ratio: 3/4` |
| カードのグリッド | `repeat(auto-fill, minmax(156px, 1fr))`、間隔は縦 32px・横 20px (cardSize 標準) |
| 書影ビューのグリッド | `repeat(auto-fill, minmax(124px, 1fr))`、間隔 6px |
| フォーカスリング | `outline: 2px solid var(--ring); outline-offset: 2px`。shadcn の `ring-offset-*` は使わない |
| 押せない状態 | opacity 0.45 (チップは 0.4) |
| アイコン | Lucide (`lucide-react`、shadcn と同じ) |

### 1.4 デザインシステムのルール (readme.md より)
- ボタンの文字は左寄せにする (中央に揃えない)
- 2px の区切り線を細い線に変えたり、余白で置き換えたりしない
- 朱色は主要な操作と小さな強調にだけ使う
- 守らせる仕組み: ESLint で、クラス名に `rounded-` `shadow-` `ring-offset-` を書いたら警告にする。書き出したファイルの `_adherence.oxlintrc.json` に同じ趣旨のルールがあるので、それを元にする

### 1.5 ダークモードの考え方

デザインにはライトモードしかないので、次の方針で導いた。

- **色の段階 (ramp) を反転させる**: ライトで neutral-N を使っている所は、ダークで neutral-(1000-N) 付近を使う (例: 行の線 300 → 800、控えめな文字 700 → 400)
- **朱色はモードで変えない**: ブランド `#ec3013` も、文字を載せる面 `#dd2b0f` も、ライトと同じにする。hover と押したときは、白い文字が読めるように、どちらのモードでも暗い方へずらす (デザインシステムの readme は「暗い背景では明るい方へ」としているが、白い文字のコントラストを優先する)
- **朱色の文字だけ明るくする**: ライトの 700 (`#ae1800`) は暗い背景では読めないので、500 (`#ff563c`) にする
- **書影の色は変えない**: 写真を白黒にするのはデザインシステムのルールだが、書影は商品の情報なので白黒にせず、そのまま出す (ライトと同じ)

コントラスト比 (ダークの背景 `#1a1918` に対して。計算済み):

| 色 | 比 | 判定 |
|---|---|---|
| 文字 `#f3f2f2` | 15.7 | AA |
| 控えめな文字 `#bab6b6` | 8.7 | AA |
| さらに控えめな文字 `#9b9797` | 6.1 | AA |
| 朱色の文字 `#ff563c` | 5.6 | AA |
| 朱色 (ブランド) `#ec3013` | 4.2 | UI 部品の基準 (3:1) を満たす。文字には使わない |
| 太い区切り線 (文字色 35%) | 3.0 | UI 部品の基準 (3:1) を満たす |

朱色の面と白い文字 (§7-12 の案 B。どちらのモードも同じ):

| 組み合わせ | 比 | 判定 |
|---|---|---|
| `#ffffff` on `#dd2b0f` (通常) | 4.74 | AA |
| `#ffffff` on `#ae1800` (ライトの hover・ダークの押したとき) | 7.17 | AA |
| `#ffffff` on `#c42309` (ダークの hover) | 5.85 | AA |
| `#ffffff` on `#7c1405` (ライトの押したとき) | 10.72 | AA |

ライトの背景の上の朱色の文字 `#ae1800` は 6.4:1 (AA)。デザインのモックでは、ナビやリンクの文字に `#ec3013` (3.8:1) を使っていたが、デザインシステムの readme にある「本文サイズの朱色の文字には 700 を使う」に合わせて `--accent-text` に揃える。

### 1.6 テーマの切り替え

- `next-themes` を使う (shadcn の公式の方法)。`<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>`
- 初期値は「端末の設定に合わせる」。ユーザーが選んだテーマは `localStorage` に保存する (DB には保存しない。ログインしていなくても使えるようにするため)
- `<html suppressHydrationWarning>`。テーマのクラスは描画前のスクリプトで付くので、ISR のページでも一瞬白く光らない
- CSS に `color-scheme: light` / `dark` を書き、スクロールバーやフォーム部品の色もテーマに合わせる
- `export const viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f3f2f2" }, { media: "(prefers-color-scheme: dark)", color: "#1a1918" }] }`
- 切り替えボタン: ヘッダーの右端 (アバターの左) に、アイコンだけのボタン (`Sun` / `Moon`) を置く。押すと `DropdownMenu` で「ライト」「ダーク」「端末の設定に合わせる」を選ぶ。スマホではヘッダーのメニューの中に入れる

---

## 2. 共通の部品

shadcn/ui の部品を `npx shadcn@latest add` でコピーし、コピーした直後に次の共通の直しを入れる。

- `rounded-*` `shadow-*` `ring-offset-*` を外す
- ボタン系の `justify-center` を `justify-start` にする (文字を左寄せ)
- hover と押したときの色を `--primary-hover` / `--primary-active` にする
- フォーカスリングを §1.3 の形に揃える

Radix を使う部品はクライアント部品になる。操作のある所だけで使い、カードや表など表示だけの部分は Server Component のまま描く。

| デザインの部品 | 使う shadcn の部品 | 直すところ・補足 |
|---|---|---|
| `SiteHeader` | — (自作) | sticky、下に 2px の線。中は `max-width:1240px`、`padding:12px 24px`、`gap:24px`。ロゴ (朱色の 18px の■ + 文字)、ナビ「ホーム」「さがす」、検索欄、テーマ切替 (§1.6)、アバター (30px の■にイニシャル。背景は文字色、文字は背景色) + 名前 + 「ログアウト」/ 未ログインなら「ログイン」 |
| 検索欄 | `Input` | 背景は面の色、左に虫眼鏡、最大幅 460px。フォーカス時は枠を `--brand` に |
| `Button` (primary / secondary / ghost / icon) | `Button` (variant: default / outline / ghost、size: icon) | 影を外し、文字を左寄せにする。default は `--primary` の面に白い文字。ghost の文字は `--accent-text` |
| `Segmented` (AND/OR・並び順・表示) | `ToggleGroup` (`type="single"`) | 選んだ方を `--primary` で塗り、文字は白。区切りは 1px の `--border`。何も選ばれていない状態にならないようにする (選択中をもう一度押しても外れない) |
| `FilterChip` | `Toggle` | 枠 1px の `--chip-border`、`padding:5px 10px`、13px + 件数 11px。選択中は `--primary` で塗り、文字は白 (`aria-pressed`)。0件は `disabled` で opacity 0.4 |
| `TagLink` | `Badge` (variant `outline-primary` を追加) | 枠は `--brand`、文字は `--accent-text`、13px。`<Link>` として描き (`asChild`)、hover で `--accent-tint` |
| `SelectedTag` | `Badge` (variant `tint` を追加) + `X` アイコン | `--accent-tint` の面。押すと外れる |
| `CoverImage` | — (自作) | `next/image`、3:4、背景は面の色。書影がないときはアイコンを出す |
| `SectionHeading` | — (自作) | 上に 2px の文字色の線、`padding-top:14px`、左に h2、右に補足 (12px、`--muted-foreground`) |
| `SeriesCard` | — (自作) | shadcn の `Card` は角丸・影・余白が前提で、デザインのカード (面のない書影 + 文字) とは別物なので使わない (§2.1) |
| 新刊カレンダー・巻一覧 | `Table` | 見出し行は 11px・字間 .06em、下に 1px の `--border`。行の下に 1px の `--line`、hover で `--accent` (§2.2、§3.3.1) |
| 巻一覧の「すべての巻を表示」 | `Collapsible` | — |
| スマホの絞り込みパネル (初期案) | `Sheet` (下から出す) | 現行 UI では [絞り込み表](../src/components/search/facet-table.tsx) を縦に並べる |
| ヘッダーのメニュー (スマホ)・テーマの選択 | `DropdownMenu` | 角丸・影を外し、枠 1px の `--border` にする |
| ログイン・新規登録フォーム | `Input` + `Label` | [`useActionState` で Server Actions を呼ぶ](../src/app/auth/auth-form.tsx)。入力の検証はサーバー側の Zod で行う |
| お気に入りの追加などの通知 | `Sonner` | 角丸・影を外し、枠 1px。テーマは `next-themes` に合わせる |
| 読み込み中の表示 | `Skeleton` | 書影と同じ 3:4、面の色。角丸なし。動きを減らす設定の端末では点滅させない (`motion-safe:animate-pulse`)。作り方は §2.4 |
| マイページのタブ (お気に入り / 読了 / プロフィール) | `Tabs` | 選択中のタブは下に 2px の `--brand` の線 |

### 2.1 作品カード (`SeriesCard`)

| 種類 | 表示する内容 | 使う場所 |
|---|---|---|
| `recommend` | 書影 / 推薦理由 (11px 700、`--accent-text`) / 作品名 (2行まで) / 著者 | ホーム「あなたへのおすすめ」 |
| `release` | 書影 / 作品名 / 著者 / 「10/10(土) 発売 · 全3巻」(11px、`--subtle-foreground`) | ホーム「新作・新刊」 |
| `list` | 書影 / 作品名 / 著者 / タグ行 (ジャンル1 · 雰囲気1 · サブジャンル2 を「 · 」でつなぐ) | さがす (リスト表示) |
| `cover` | 書影だけ。hover で、`--overlay` (暗い面) の上に作品名・著者・「10/10(土) 発売 · 全3巻」を `#f3f2f2` の文字で重ねる (ライトでもダークでも同じ) | さがす (書影表示、最初はこちら) |
| `similar` | 書影 / 共通点 (11px 700、`--accent-text`) / 作品名 / 著者 | 詳細「似ているシリーズ」 |

- カード全体を `<Link>` にし、hover で文字を `--accent-text` にする
- タッチ端末 (`@media (hover: none)`) では、`cover` の情報を書影の下端に帯で常に出す (§7-3)

### 2.2 新刊カレンダーの行 (`ReleaseCalendarRow`) — 案 B から使う

```
| 発売日 72px | 書影 52px | タイトル / 著者 (残りの幅) | レーベル 140px | 巻数 64px |
```

- 見出し行: 11px、字間 .06em、`--muted-foreground`、下に 1px の `--border`
- データ行: 上下の余白 12px、下に 1px の `--line`、hover で `--accent` の面
  - 発売日: 「10.10」形式、800、20px
  - タイトル: 15px 700。その下に「著者　タグ行」(12px、`--muted-foreground`)
  - レーベル・巻数: 13px
- セクション見出しは、案 B と同じく下に 2px の `--foreground` の線を引き、右に「{n}シリーズ」
- スマホ (幅 640px 未満): レーベル列と巻数列を消し、「レーベル · 全3巻」をタイトルの下の行にまとめる

### 2.3 (削除) 「AIで探す」ボタン

2026-10-15 に自然言語検索をやめたので、作らない。検索欄は通常の検索 (入力に合わせた絞り込み) だけ。

### 2.4 読み込み中の枠 (2026-11-23)

`Suspense` の `fallback` には、空白ではなく**本物と同じ形の枠**を出す。表示が入れ替わるときに、位置がずれないようにするため。

- 枠は本物の部品と同じファイルに `〇〇Skeleton` という名前で置く。並べ方のクラス (グリッドの列・間隔・枠線) は本物と同じ定数を使う。本物の形を変えたら、枠も一緒に直す
- 文字の行は `SkeletonLine` (`components/common/loading.tsx`) で描く。行の高さは本物の「文字の大きさ × 行の高さ」と同じにして、帯だけを細くする
- 見出しや表の見出しの行など、データによらず決まっている文字は、枠でも本物の文字を出す
- 枠のまとまりは `Loading` で囲む。画面の読み上げには「読み込み中」とだけ伝え、帯は読ませない
- 帯の長さは番号で少しずつ変える (`lineWidth`)。乱数を使うと、サーバーとブラウザで形が変わってしまう

| 枠 | 置き場所 | 使う場所 |
|---|---|---|
| `SeriesCardSkeleton` / `SeriesRowSkeleton` / `SeriesGridSkeleton` | `series/series-card.tsx` | おすすめ・新作 (横1行)、似ているシリーズ、マイページ、さがす (書影 / リスト)、「さらに見る」の続き |
| `SeriesListSkeleton` (あらすじ / カード / 表) | `series/series-list.tsx` | 書影なしの版の各一覧、新刊カレンダー、さがす (あらすじ / カード / 表) |
| `SeriesCollectionSkeleton` | `variants/*/collection.tsx` | `SeriesCollection` と同じ欄・同じ並べ方 |
| `DetailSkeleton`、`VolumeTableSkeleton` | `variants/*/detail.tsx`、`variants/*/volume-table.tsx` | 作品詳細 |
| `LibrarySkeleton`、`TagTableSkeleton`、`SynopsisSkeleton` | `series/detail-parts.tsx` | 作品詳細 (両方の版) |
| `FacetTableSkeleton` | `search/facet-table.tsx` | さがすを最初に開いたとき |
| `ReleaseCalendarSkeleton` | `home/release-calendar.tsx` | ホーム |
| `AuthFormSkeleton` | `app/auth/auth-form.tsx` | ログイン。ログイン後の戻り先 (URL の `next`) を読み終えるまで、入力欄を出さない (読む前に出すと、差し替わるときに入力が消えたり、戻り先が `/` のまま送られたりする) |

- ホームの「あなたへのおすすめ」は、ログインの確認とおすすめの計算を待たずに枠を出す。ブラウザにログインの Cookie があれば見出しと作品の並びの枠を、無ければログインの案内を最初の描画から出し (描画前のスクリプトが `<html data-session>` を付け、CSS で出し分ける)、作品の並びだけを後から差し込む

---

## 3. 画面ごとの仕様

以下は基本となる画面案。実装で変わった件数、カレンダーと巻一覧の表示、詳細ページの戻り先は [現行実装との差分](requirements.md#現行実装との差分) にまとめている。

### 3.1 ホーム `/`

上から順に、間隔 56px:

| # | セクション | 中身 |
|---|---|---|
| 1 | **あなたへのおすすめ** (ログイン時) | 補足「お気に入り・読了した作品から選んでいます」。`recommend` カードを6枚 |
| 1' | (未ログイン時) | 面の色 (`--muted`) に「あなたへのおすすめ」+「ログインすると、お気に入り・読了した作品をもとにおすすめが表示されます。」+ `Button` (default)「ログイン」 |
| 2 | **新作・新刊** | **最近発売されたシリーズからランダムに12枚**選び、`release` カードで出す。表示を開くたびに入れ替わる。補足は「最近発売された作品からランダムに表示」 |
| 3 | **新刊カレンダー** (案 B) | 最近発売されたシリーズを、**発売日の新しい順に表**で出す (`ReleaseCalendarRow`)。右上に「{n}シリーズ」。最初は30行で、「さらに見る」で30行ずつ足す |

「最近発売された」の定義:
- `latest_published_date` が **今日 (JST) から30日前〜今日** の範囲にある親シリーズ。未来の日付 (発売予定) は含めない (§7-9)
- 範囲内が12件に満たないときは、日付の新しい順に上位100件まで広げて、そこからランダムに選ぶ
- セクション2と3は同じ候補の集合を使う。2はその中からランダムに選び、3は全件を日付順に並べる

スキップリンク ([SkipLink](../src/components/common/skip-link.tsx)。見た目と動きは §3.2 と同じ): カレンダーにたどり着くまでに、おすすめと新作の作品を1つずつ通らなくて済むようにする
- ヘッダーの次に「新作・新刊へ移動」「新刊カレンダーへ移動」
- カレンダーの表の後ろに「ページの先頭へ戻る」。最後まで見た人が、全件を通らずに戻れるようにする。戻り先は上の2つのリンクの場所で、すぐに別の欄を選び直せる
  - 表の前には置かない。カレンダーには自分で選んで入るので、着いてすぐ戻ることは少ない

推薦理由のラベルの種類 (デザインに出てくるもの): 「『X』と同じ著者」「#A #B がお気に入りに近い」「#A #B の傾向から」「『X』の読者に人気」

### 3.2 さがす `/search`

- 件数 (12px、`--muted-foreground`) + h1 (34px)。h1 の文言は条件によって変える:
  - 入力した語がある: 「『〇〇』の検索結果」
  - タグだけで絞っている: 「タグで絞り込み」
  - 条件なし: 「すべてのシリーズ」
- 絞り込みの表: 上に 2px の `--foreground` の線。行ごとに、左 110px に分類名と「N件選択」(`--accent-text`)、右に `FilterChip` を並べる。行の下に 1px の `--line`
  - チップの件数: **入力した語だけで絞った集合**で、そのタグを持つ作品の数 (デザインの `base` と同じ)
  - チップの並び: 選んだもの → 件数の多い順
  - **サブジャンルは 883 種類ある**ので、すべてのチップを高さ 200px の範囲 (枠線なし) に入れ、その中だけを縦にスクロールさせる。6 段目が途中で切れる高さにして、続きがあると分かるようにする。範囲そのものにもフォーカスでき、キーボードでもスクロールできる (2026-12-12 に「すべて表示」から変更)
  - チップはブラウザで組み立てる。サーバーからはタグの名前と件数だけを受け取る (サーバーで描くと、チップごとのリンク先とクラス名でタグを押すたびに約 1.4MB を送っていた。2026-12-12 に変更して約 270KB)
  - 押したチップは、サーバーの応答を待たずに選択中 (外すときは選んでいない) の見た目にする。画面が次の条件に変わったら、その条件のとおりに出す
- スキップリンク: タグは 900 以上あり、Tab で1つずつ通ると結果にたどり着けない。そこで、タグを飛ばすリンクを置く ([SkipLink](../src/components/common/skip-link.tsx))
  - 表の手前に「検索結果へ移動」「検索条件へ移動」、サブジャンルの手前に「サブジャンルを飛ばす」(飛び先は条件の行)
  - ふだんは見えず、フォーカスが来たときだけ、その場所の左上に重ねて出す (枠 2px `--foreground`、地 `--background`、13px 太字)
  - 飛び先は、固定のヘッダーに隠れないよう、画面の上端から 176px 空けて止める (ヘッダーは幅 375 以下で3段に折り返し、154px になる)
- 条件を変えたら (タグ・AND / OR・並び順・表示・選んだタグの ×・リセット・ヘッダーの検索欄)、次の画面が届くのを待たずに、見出し・選んだタグ・切り替えを押した先の条件にし、件数と結果を読み込み中の枠 (選んだ表示と同じ形) に替える。前の条件の結果を残さないため (本番では次の画面が届くまで約 1 秒かかる)。続けて押したときは、最後に押した先の画面が届くまで待つ ([SearchNavigation](../src/components/search/search-navigation.tsx))
- 条件の行 (下に 2px の divider): 複数タグの条件 `Segmented` / 並び順 `Segmented` [**新しい順 (初期値)** | 人気順 | タイトル順] / 表示 `Segmented` / 「条件をリセット」(`Button` ghost、条件があるときだけ右端に出す)
- 結果は48件ずつ「さらに見る」で追加する
- タグを選んでいるとき: 「すべて含む：」(OR のときは「いずれかを含む：」) + `SelectedTag` を並べる
- 0件のとき: 「該当するシリーズが見つかりませんでした」(18px 800) + 「タグを減らすか、条件を『いずれか（OR）』にしてみてください。」+ `Button` (outline)「条件をリセット」
- 結果: `cover` (書影ビュー) または `list` (リストビュー)
- 入力した語は、タイトル・著者・イラストレーター・レーベル・あらすじ・タグ名のどれかに含まれていれば一致とする (デザインの `matchQuery` と同じ範囲)

### 3.3 作品詳細 `/series/[id]`

- 戻るボタン (`Button` ghost、文字は `--foreground`): 来た画面によって「検索結果に戻る」/「ホームに戻る」
- 2段組 (間隔 48px、狭い画面では折り返す):
  - 左: 書影 (幅 280px)
  - 右 (間隔 24px):
    1. メタ情報 (12px 700、`--accent-text`): 「白鷺文庫 ／ 全3巻 ／ 最新刊 2026/10/10」
    2. h1 34px 作品名
    3. 「著者名　／ イラスト 〇〇」(イラストの部分は `--muted-foreground`)
    4. タグの表: 上に 2px の divider。行は「分類名 96px + `TagLink`」
    5. ボタン: お気に入り (`Button` default「お気に入りに追加」→ 登録後は outline「お気に入り済み」) / 読了 (`Button` outline「読み終わった」→ 登録後は「読了済み」)
    6. h6「あらすじ」+ 本文
    7. **巻一覧** (h6「巻一覧」+ 表。デザインにないので追加。§3.3.1)
- 「似ているシリーズ」: `SectionHeading` (24px、補足は「他の作品のおすすめ」) + `similar` カード6枚

#### 3.3.1 巻一覧 (`VolumeTable`)

shadcn の `Table` を使い、案 B の新刊カレンダーと同じ行の作りにする。

| 列 | 幅 | 中身 |
|---|---|---|
| 巻 | 64px | 「1」「2」…。上中下は「3 上」のように `volume_number_sub` を足す。巻数がないものは「—」 |
| 書影 | 40px | 3:4 の小さい書影 |
| タイトル | 残りの幅 | 書籍のタイトル (15px 700)。特装版が紐付いているときは、その下に「特装版あり」(11px、`--accent-text`) |
| 発売日 | 96px | 「2026/10/10」(13px) |

- 並び順: `volume_number` の昇順 → `published_date` の昇順 (今の API と同じ)
- 特装版 (`attached_to_isbn` がある本) は行にしない。本編の行に「特装版あり」として出す
- 10巻を超えるときは、最初の10行だけ出し、「すべての巻を表示 (全N巻)」(`Collapsible` + `Button` ghost) で残りを開く
- 行を押すと、その巻の版元ドットコムのページを新しいタブで開く (ISBN から URL を作る)
- スマホ: 書影の列を消す

---

## 4. デザインにない機能 (要件定義との差分)

| 機能 (requirements.md) | デザイン | 提案 |
|---|---|---|
| F4 自然言語検索 | 専用の UI はない | ✅ **作らない** (2026-10-15)。検索欄は通常の検索だけ |
| F2 並び順 (人気) | 新しい順 / タイトル順 だけ | ✅ 人気順を足して3択にする。**初期値は新しい順** |
| F2 ページ送り | 描かれていない | 48件ずつ「さらに見る」 |
| F1 定番 / 話題 | ない | 外す |
| F5 6軸スコア / 観点別の紹介 / サブシリーズ | ない | 外す |
| F5 巻一覧 | ない | ✅ あらすじの下に足す (§3.3.1) |
| F5 読了の評価 (1〜5) | 「読み終わった」のトグルだけ | ✅ 評価の UI は出さない。読了はオン / オフだけにする (`read_series.rating` 列は残すが使わない) |
| F6 著者ページ | ない | `/search?author=` にまとめる |
| F7 ログイン画面 / F9 マイページ | ない | shadcn の `Form` `Input` `Button` `Table` `Tabs` を使い、同じトークンで新しく描く |
| スマホのレイアウト | ヘッダーは flex-wrap で折り返すだけ | 幅 640px 未満では、ヘッダーを「ロゴ + 検索アイコン + メニュー」の1段にし、絞り込みの表は折りたためるようにする |

---

## 5. 推薦理由・共通点ラベルを作る仕組み

下表は初期案。現在は [表示用のラベルをアプリ側で作る](../src/features/series/reasons.ts)。おすすめに使うのは「同じ著者」「共通タグ」「傾向」の3種類。

| ラベル | 作り方 (RPC の中) | 優先度 |
|---|---|---|
| 『X』と同じ著者 | 元にした作品 (お気に入り・読了) と `author` が一致する | 1 |
| 『X』の読者に人気 | その作品が、元にした作品のうち1つの「似ているシリーズ」の上位5件に入っているとき | 2 |
| #A #B がお気に入りに近い | 元にした作品と共通するタグのうち、`usage_count` の少ない (珍しい) 上位2つ | 3 |
| #A #B の傾向から | 上のどれにも当てはまらないとき。結果の作品のタグのうち、元にした作品に多いタグの上位2つ | 4 |
| 同じ著者 · #A #B (似ているシリーズ) | 著者が一致すれば「同じ著者」。それに**共通ジャンル**の珍しい順の上位2つを足す (候補はジャンルが2つ以上同じ作品なので、必ず共通ジャンルがある) | — |

- 「似ているシリーズ」の補足はデザインでは「タグと著者の共通点から」だが、実際の並び順はジャンルで絞ったうえで theme / mood / reader のベクトルの近さで決まり、表示とずれる。そのため補足は **「他の作品のおすすめ」** に変える

---

## 6. コンポーネント構成

```
components.json                  # shadcn/ui の設定 (style: new-york、Tailwind v4、alias は @/components)
app/globals.css                  # §1 のトークン (:root / .dark) と @theme inline
components/
  ui/                            # shadcn/ui からコピーした部品 (Modernist に合わせて書き換え済み)
    button.tsx  input.tsx  label.tsx  form.tsx  toggle.tsx  toggle-group.tsx  badge.tsx
    table.tsx  collapsible.tsx  sheet.tsx  dropdown-menu.tsx  tabs.tsx  skeleton.tsx  sonner.tsx
  theme/ThemeProvider.tsx        # 'use client'。next-themes の設定
  theme/ThemeToggle.tsx          # 'use client'。Sun / Moon + DropdownMenu
  layout/SiteHeader.tsx
  layout/HeaderSearch.tsx        # 'use client'。入力 → 300ms 待って router.replace (通常の検索)
  common/SectionHeading.tsx  common/CoverImage.tsx
  series/SeriesCard.tsx          # variant: recommend | release | list | cover | similar (自作)
  series/SeriesGrid.tsx
  series/TagTable.tsx  series/VolumeTable.tsx
  home/LoginPrompt.tsx
  home/RecentReleases.tsx        # 候補からランダムに12件
  home/ReleaseCalendar.tsx       # 案 B の表 + さらに見る ('use client' は「さらに見る」部分だけ)
  search/FacetTable.tsx  search/SearchControls.tsx  search/ResultsView.tsx
  user/LibraryActions.tsx        # 'use client'
lib/utils.ts                     # shadcn の cn() (clsx + tailwind-merge)
lib/format/date.ts               # 10/10(土)・10.10・2026/10/10 の3形式。JST で固定する
```

- `components/ui/` は shadcn 専用にする。`npx shadcn@latest add` で更新するとき、自作の部品と混ざらないようにするため
- 自作の汎用部品 (SectionHeading、CoverImage) は `components/common/` に置く

---

## 7. 未決事項 (画面)

| # | 論点 | 結論 |
|---|---|---|
| 1 | 正確なデザインの値 | ✅ 書き出したファイルから反映した |
| 2 | 書影の比率 | ✅ デザインの 3:4 に合わせる。実際の表紙 (約 105:148) は `object-fit: cover` で上下を少し切る |
| 3 | タッチ端末での書影表示 | ✅ 書影の下端に、作品名と発売日の帯を常に出す |
| 4 | 読了の評価 | ✅ 出さない |
| 5 | 自然言語検索 | ✅ 作らない (2026-10-15) |
| 6 | 並び順 | ✅ 新しい順 (初期値) / 人気順 / タイトル順 |
| 7 | 詳細ページに足すもの | ✅ 巻一覧を足す |
| 8 | 「似ているシリーズ」の補足 | ✅ 「他の作品のおすすめ」 |
| 9 | 新刊カレンダーに発売予定 (未来の日付) を含めるか | ✅ 含めない (今日以前だけ) |
| 10 | 「最近」の期間 | ✅ 30日 |
| 11 | 新作・新刊のランダム表示の件数 | ✅ 12件 |
| 12 | 主要ボタンの文字のコントラスト | ✅ 案 B。文字を載せる朱色の面を `#dd2b0f`、文字を `#ffffff` にして 4.74:1 (AA)。背景の上の朱色の文字も `--accent-text` に揃える |
| 13 | ダークモード | ✅ 入れる。初期値は端末の設定に合わせる (§1.5、§1.6) |

---

## 8. 2つの版 (書影あり / 書影なし) (2026-10-16)

同じコードから、見た目の違う2つのサイトを出す。ビルド時の環境変数 `NEXT_PUBLIC_UI_VARIANT` で切り替える (`src/lib/variant.ts`)。

| | 書影あり (`cover`、既定) | 書影なし (`nocover`) |
|---|---|---|
| 元にしたデザイン | 案 A「グリッド」(`design/mock/`) | 「書影なし」のあらすじ型 (`design/mock-nocover/`) |
| ホームのおすすめ・新作・新刊 | 書影のカード (新作・新刊は12件) | あらすじ型 (新作・新刊は6件) |
| 新刊カレンダー | 表 + 書影の列 | 表 (書影の列なし) |
| さがすの「表示」 | 書影 (初期値) / リスト | カード / 表 / あらすじ (初期値) |
| 詳細 | 左に書影、右に情報 | 大きなタイトル、巻数・最新刊・レーベルの帯、あらすじとタグの2列 |
| 巻一覧 | 書影の列あり | 書影の列なし |
| OGP の画像 | 書影 | なし |

- 版で変わるのは見た目の部品だけ。データの取得・検索・ログイン・お気に入りは共通
- 版で変わるコードは `src/variants/` に版ごとに分けて置く (2026-11-02)。`cover/` と `nocover/` は同じ名前のものを同じ形で持ち、どちらを使うかは `src/variants/index.ts` の1か所だけで決める
  - `collection.tsx`: `SeriesCollection` (ホーム・似ているシリーズ・マイページの並べ方)
  - `collection.tsx` には、その読み込み中の枠 `SeriesCollectionSkeleton` も置く
  - `home.tsx`: 新作・新刊の件数、新刊カレンダーの書影の列
  - `detail.tsx`: 作品詳細の本体 (`DetailLayout`) とその読み込み中の枠 (`DetailSkeleton`)・余白・OGP の画像。`volume-table.tsx`: 巻一覧
  - `search.ts`: さがすの「表示」の選択肢と初期値。クライアント部品からも読むので、`features/search/params.ts` で別に選ぶ
  - 両方の版が使う部品は今までどおり `src/components/` (詳細ページの共通部品は `series/detail-parts.tsx`)。`ResultsView` (さがす) は URL の表示の種類で切り替わるので版の分岐は持たない
- 版にない表示を URL で指定されたとき (例: 書影ありの版で `?view=table`) は、その版の初期値で表示する
- ローカルで両方を同時に動かすときは、書影なしの版を `NEXT_DIST_DIR=.next-nocover` で別の置き場所にする (`.claude/launch.json` の `ranobe-next-nocover`、ポート 3101)
