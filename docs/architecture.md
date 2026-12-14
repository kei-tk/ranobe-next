# ranobeNext アーキテクチャ設計書

- 作成日: 2026-10-13
- 現在の構成を読むなら §2〜7 と §11。§1・§8・§9 は旧版と移行の記録、§12 は移行時の検討事項。
- 関連資料: [要件定義と現行実装との差分](requirements.md#現行実装との差分) / [画面設計](ui-design.md) / [ドキュメントの目次](README.md)

---

## 1. 移行元アプリの整理 (As-Is)

元リポジトリ (`light-novel-finder`) の資料とコードから、Vite・FastAPI で動いていた旧版の仕様と制約を整理した。

| 資料 | 読み取ったこと |
|---|---|
| `CLAUDE.md` / `AGENTS.md` (中身は同じ) | プロジェクトの目的、DB 構成、データパイプライン、Gemini の運用、既知の問題、開発規約 |
| `backend/deploy/README.md` | 本番構成 (Azure VM + Caddy)、メモリの制約、**API コストの警告 (レート制限とキャッシュを推奨)** |
| `backend/data/vector_cache/README.md` | npz キャッシュの扱い (DB が正本で、npz は派生データ) |
| `backend/cache/ft/facet_split_spec.md` | 6観点 (plot/cast/theme/mood/reader/review) の定義と境界のルール |
| `design/philosophy.md` | デザイン哲学「灯火索引 — Lamplit Index」 |
| `backend/app/**`, `frontend/src/**` | 機能の仕様 (requirements.md の F1〜F9 に反映済み) |

### 1.1 旧版アプリの要件 

**プロダクトの目的**
- 日本のライトノベルを、タイトルではなく「**雰囲気・気分・観点**」から探せる推薦システム
- 書誌は openBD と版元ドットコム (hanmoto.com) から集める。シリーズ判定、タグ付け、6軸の雰囲気スコアは Gemini で付ける

**データの要件**
| 項目 | 内容 |
|---|---|
| 単位 | 書籍 (`openbd_test_books`、ISBN が主キー) → シリーズ (`openbd_test_series`) |
| シリーズの関係 | 親子 (`parent_series_id`)。一覧に出すのは親だけ。特装版は `attached_to_isbn` で本編に紐付ける |
| 雰囲気スコア | 6軸、0〜100、**1刻み** (5刻みや10刻みに丸めない) |
| 認知度 | `popularity_score` (長期の累計) と `momentum_score` (直近の話題、理由テキスト付き) |
| タグ | ジャンル (固定24種) / 雰囲気 / サブジャンル (サブカテゴリ7種)。公式タグと AI 生成タグを区別し、重要度 1〜3 を持つ |
| 6観点のテキストとベクトル | レビュー要約 (Grok で収集) から6観点のテキストを作り、それぞれを埋め込む。**作るのは親シリーズだけ** |
| 件数 | ベクトルのあるシリーズは 8,204件 (2026-07 時点の npz) |

**検索・推薦の要件**
- 自然言語クエリを6観点に分け、観点ごとに照合する。1つのベクトルで全体を照合すると「学園恋愛もの」のような一般的な語に結果が引っ張られるので、それを避けるため
- 「百合 / 女の子同士の恋愛 / GL」のような言い換えに強いこと (3072次元にした理由)
- ジャンルは AI が推定するが、ユーザーが UI で変えられること
- 類似作品は「ある観点で非常に近い」作品を上位に出す (二乗の項)。対象作品の一番珍しいジャンルで絞り込む

**運用・非機能の制約**
- 1検索ごとに OpenAI の費用がかかる。URL が広まると際限なく呼ばれる恐れがあるので、レート制限とキャッシュが必要 (deploy README の警告)
- Gemini 側の制約: PROHIBITED_CONTENT は回避できない。RPD (1日100K) を超えたら止める。どちらもパイプラインの話で、検索アプリには関係しない
- 破壊的な DB 操作は、dry-run と確認を先に行う。DOWN 用のマイグレーションはないので、復旧はバックアップ頼み

**デザインの要件 (`design/philosophy.md`)**
- 「灯火索引」: 読書灯の橙の光と、索引の精密さを組み合わせる
- クリーム地、角のない形、橙・琥珀・黄金の色だけを使う。文字は焦茶で、黒にはしない。余白を大きく取り、大きな見出しと小さな注記の差でリズムを作る
- ※ 今のフロント (`tailwind.config`) はピンクと水色の「ポップ」配色で、この哲学とは違う
- → **ranobeNext では、どちらも採用しない**。claude.ai Design の案 A「グリッド」(Modernist、モノトーン + 朱色1色、角丸なし) に統一する (ui-design.md §1)

### 1.2 旧版の構成

```mermaid
flowchart LR
  B[ブラウザ<br>Vite + React SPA] -->|/api| C[Caddy]
  C --> F[FastAPI 1 worker<br>Azure VM 2GB]
  F -->|起動時にロード| N[(facets.npz<br>578MB / 3072次元)]
  F -->|service key| S[(Supabase Postgres)]
  F --> O[OpenAI<br>gpt-5.5 分割 + 3-large 埋め込み]
  B -->|anon key| A[Supabase Auth]
  P[Python パイプライン<br>ローカル実行] --> S
  P -->|rebuild_vector_cache| N
```

問題点: 検索に必要な状態 (600MB の行列) がアプリのプロセスのメモリに乗っている。そのためサーバーレスにできず、スケールもできない。

---

## 2. ranobeNext の構成

**2026-10-15 の方針変更**: 自然言語検索 (AI 検索) は作らない。似ているシリーズとおすすめは、ベクトル専用の細いテーブル `series_vectors` に対して RPC の中でその場で計算する (§4.3)。アプリから OpenAI は呼ばない。

```mermaid
flowchart LR
  subgraph Vercel
    MW[proxy.ts<br>セッション更新 / 認証ガード]
    RSC[Server Components<br>ページ描画]
    SA[Server Actions<br>ログイン・登録・お気に入り・読了]
    RH[Route Handlers<br>/api/search<br>/api/revalidate]
  end
  B[ブラウザ] --> MW --> RSC
  B --> SA
  B --> RH
  RSC -->|anon / ユーザー JWT| PG
  SA -->|ユーザー JWT + RLS| PG
  RH -->|anon| PG
  subgraph Supabase
    PG[(Postgres + pgvector<br>series_vectors<br>RPC 関数)]
    AU[Auth]
  end
  SA --> AU
  P[Python パイプライン<br>元リポジトリ] -->|service key<br>作品データ・ベクトル| PG
  P -->|データ更新後| RH
```

### 2.1 設計方針

| # | 方針 | 理由 |
|---|---|---|
| 1 | **アプリはステートレスにする**。状態はすべて Postgres に置く | Vercel で動かせて、スケールも簡単になる |
| 2 | **計算に使うデータは細いテーブルに分ける** | Supabase は Micro (共有バッファ 256MB)。使う列だけの `series_vectors` (約151MB) ならメモリに収まり、その場で計算しても間に合う |
| 3 | **検索と推薦は SQL 関数 (RPC) にまとめる** | 1往復で済み、ロジックが1か所にまとまる |
| 4 | **アプリでは service role key を使わない** | 公開データは anon + RLS の read-all で読み、ユーザーデータはユーザーの JWT + RLS で扱う。キーが漏れたときの影響を小さくする |
| 5 | **データパイプラインは元リポジトリのまま** | パイプラインの書き込み先は DB だけで、アプリとのつながりは「DB のスキーマ」と「再検証の Webhook」の2つだけにする |
| 6 | **アプリから有料の外部 API を呼ばない** | 自然言語検索をやめたので、OpenAI のキー・コスト・レート制限の仕組みが要らなくなった |

---

## 3. リポジトリ構成 (ranobeNext)

画面、データ取得、表示部品、テストの置き場所は次のとおり。

```
ranobeNext/
  src/
    app/
      layout.tsx               # フォント、テーマ、ヘッダー、Toaster
      page.tsx                 # ホーム、新刊、おすすめ
      search/page.tsx          # URL の条件で検索・絞り込み
      series/[id]/page.tsx     # 作品詳細と似ているシリーズ
      auth/                    # ログイン・新規登録ページとフォーム
      account/page.tsx         # お気に入り・読了一覧 (ログイン必須)
      api/
        search/route.ts        # 「さらに見る」用の続きの検索結果
        revalidate/route.ts    # パイプラインからのキャッシュ再検証
      globals.css              # ライト・ダークのデザイントークン
    components/                # 共通 UI と画面用の部品
    features/
      search/                  # URL クエリと検索条件の変換・検索 RPC の呼び出し
      series/                  # 作品データの取得と推薦理由の組み立て
      user/                    # 認証とお気に入り・読了の操作
    lib/supabase/              # 公開データ用、Cookie 付き、ブラウザ用のクライアントなど
    variants/                  # 書影あり／なしで異なる表示部品と設定
    proxy.ts                   # セッション更新とログイン必須ルートの判定
  supabase/                    # ローカルテスト用のスキーマと架空データ
  tests/                       # 結合テスト・E2E
  design/                      # 画面モック
  docs/                        # 設計・テストケース・開発実績の資料
```

**役割の分け方**
- ページと API は `app/`、データ取得と操作は `features/`、Supabase の接続や共通処理は `lib/` に置く。画面用の Server Component から `features/` を呼ぶ場合も、DB との通信は `features/` に置く
- `components/ui/` は shadcn 専用にし、自作の部品を混ぜない (`npx shadcn@latest add` での更新と衝突させないため)。Radix を使う部品はクライアント部品なので、操作のある所だけで使う
- DB に接続するサーバー用モジュールは `import "server-only"` で境界を示す。`features/search/params.ts` など、URL を扱う共通処理はクライアントでも使う
- 本番用のマイグレーションは元リポジトリの `backend/migrations/` で管理する。このリポジトリの [`supabase/migrations/`](../supabase/migrations/) は、本番から書き出したスキーマとローカルテスト用の差分を持つ

---

## 4. データアクセスの設計

### 4.1 Supabase クライアントとキー

| クライアント | キー | 使う場所 | 権限 |
|---|---|---|---|
| server (Cookie 付き) | anon + ユーザー JWT | RSC / Server Actions / Route Handlers | RLS どおり。公開テーブルは読むだけ、ユーザーテーブルは本人の分だけ |
| browser | anon | `/auth` のサインイン・サインアップ | Auth だけ |
| service role | — | **アプリでは使わない** (パイプライン専用) | — |

確認済み: `openbd_test_series` / `openbd_test_books` / `tags` は RLS が有効で、`FOR SELECT USING (TRUE)` のポリシーがある (008 / 011 / 004)。書き込みのポリシーはないので、anon で書き込むことはできない。

### 4.2 列の取得ルール

- 一覧・詳細の画面にベクトル列を渡さない。カードと一覧の書影は `series_cards` から取得する
- 詳細ページでは、カードの情報に加えてキャッチコピーと巻一覧の必要な列を取得する

### 4.3 RPC 関数

| 関数 | 引数 | 戻り値 | 呼ぶ場所 |
|---|---|---|---|
| `search_series` | `q text`、`genres` / `atmospheres` / `sub_genres text[]`、`tag_mode text` ('and' / 'or'、3つの分類すべてに同じ条件がかかる)、`author text`、`sort text` ('new' (初期値) / 'popularity' / 'title')、`p_limit int = 48`、`p_offset int = 0` | カード用の列 + `total bigint` | さがす (一覧 / キーワード) |
| `facet_counts` | `q text`、`author text` (タグの条件は渡さない) | `(category text, tag text, n int)` | さがす (チップの件数) |
| `recent_releases` | `p_days int = 30`、`p_min int = 12`、`p_fallback int = 100` | カード用の列 (発売日の新しい順) | ホーム (新作・新刊 / 新刊カレンダー) |
| `similar_series` (035) | `p_series_id uuid`、`p_limit int = 12` | `(series_id uuid, score real)` | 詳細ページ。`series_vectors` でその場で計算する |
| `recommend_series` (035) | `p_series_ids uuid[]`、`p_limit int = 12` | `(series_id uuid, score real)` | おすすめの本体 |
| `recommend_for_me` (035) | `p_limit int = 12` | `(series_id uuid, score real)` | ホーム (ログイン時) |

- `search_series` / `facet_counts` / `recent_releases` は 036 で作成済み。どれも `series_cards` (カード用の細いテーブル) を読む。実測 (2026-10-16): 0.08〜0.24秒
- 推薦理由・共通点のラベルは、取得したカードとタグ件数をもとに [アプリ側で組み立てる](../src/features/series/reasons.ts)
- 読み取り RPC は呼び出し元の権限で実行する。実行権限の詳細と本番との差分は、対象環境のマイグレーションを参照
- 034 で作った `search_semantic` (自然言語検索) は使わない。消すかどうかは HNSW と合わせて決める (§12-6)

**`search_series` / `facet_counts` の処理** (デザインの「さがす」画面用)
- `q` は、タイトル・著者・イラストレーター・レーベル・あらすじ・タグ名をまとめた `series_cards.search_text` の部分一致。タグのチップを選んだ場合は、別の条件として AND / OR で絞る
- `facet_counts` は、**入力した語 (と著者) だけで絞った集合**に対してタグを `unnest` し、`GROUP BY` で数える。選んだタグや AND / OR の条件には左右されない (デザインの数え方と同じ)。親シリーズは約8,000件なので、毎回数えても数十ms で済む見込み
- 検索ページの Server Component が両方の結果を取得する。`GET /api/search` は「さらに見る」で検索結果だけを取得する

**`recent_releases` の処理** (ホーム用)
- 親シリーズのうち、発売済みの最新刊が JST の今日から `p_days` 日前までに発売された作品を、新しい順に返す
- その件数が `p_min` に満たないときは、今日以前の新しい順に上位 `p_fallback` 件を返す

**似ているシリーズ・おすすめは細いテーブルでその場で計算する (`series_vectors`、035)**

経緯: 最初は HNSW の RPC (034) で、`openbd_test_series` から毎回計算していた。しかしこのテーブルは 1.7GB あり (旧 3072 列・6観点・あらすじ等が同居)、Micro インスタンス (共有バッファ 256MB) では必要なベクトルがメモリに残らず、似ているシリーズが 2秒〜タイムアウトになった。そこで、計算に使う列だけを細いテーブルに分けた (2026-10-15)。

| | 内容 |
|---|---|
| `series_vectors` | `series_id`、`author`、`genre_tags`、`theme` / `mood` / `reader` (`vector(1536)`、float32)。親シリーズでベクトルがそろっている 8,204件。約151MB で共有バッファに収まる |
| 同期 | `openbd_test_series` の AFTER INSERT / UPDATE トリガー (`trg_sync_series_vectors`)。関係する列 (親子・著者・ジャンル・3観点のベクトル) が変わったときだけ動く。パイプラインは今までどおり `openbd_test_series` に書くだけ |
| `similar_series` | ジャンルの GIN インデックス (`&&`) で候補を絞り、共通ジャンルが2つ以上 (基準作品のジャンルが1つなら1つ) のものを残す。3観点の cos を候補の中での順位 p (`percent_rank`) にし、Σ (p + p²) の大きい順 |
| `recommend_series` | 3観点それぞれで元にした作品の平均ベクトル (`avg`) を作り、全件 (元にした作品を除く) との内積を順位にして同じ合成。ジャンルでは絞らない |
| `recommend_for_me` | `auth.uid()` のお気に入りと読了をそれぞれ最大50件集め、`recommend_series` に渡す。お気に入りは登録日の新しい順で、読了の取得順は未指定 |
| 結果の保存 | DB に計算結果の表を持たない。アプリは類似候補をキャッシュし、リクエストごとに表示する作品を選ぶ (§6) |

実測 (2026-10-15、Micro、REST 往復込み):
- `similar_series`: 中央値 0.16秒 / p95 0.32秒 / 最大 0.42秒 (キャッシュが温まった状態)。DB の再起動直後の1回目は約3秒
- `recommend_series` (8作品から): 中央値 0.22秒
- 手元で同じルールを計算した結果との一致: 40作品で 100%

ルールを決めるときの比較記録。旧版は「一番珍しいジャンルで絞る + 6観点」で計算していた。
- theme / mood / reader だけにした場合: 似ているシリーズ 45%。自然言語検索は、設定やキャラを指定するクエリ (VRMMO、悪役令嬢など) が 30本中12本で0件になった → 自然言語検索をやめる理由の1つ
- 全タグで「2つ以上同じ」に絞った場合: 候補が全体の約77%残り、絞り込みとして効かない
- ジャンルタグで「2つ以上同じ」に絞った場合: 候補は中央値 2,127件 (約4分の1)。旧版との一致率は 59%
- 新しいルールで、順位を「全件の中」から「候補の中」に変えた場合: 一致率 92%
- 新しいルールで、ベクトルを半精度にした場合: 一致率 100% (メモリが足りなくなったら使える手)

### 4.4 一覧と推薦で使うテーブル

| テーブル | 列 | 目的 |
|---|---|---|
| `series_vectors` (035) | `series_id` (PK、FK)、`author`、`genre_tags` (GIN)、`theme` / `mood` / `reader` (`vector(1536)`)、`updated_at` | 似ているシリーズとおすすめを、その場で計算するためのベクトル |
| `series_cards` (036) | `series_id` (PK、FK)、タイトル・著者・イラスト・レーベル・巻数・最新刊の発売日・人気・3分類のタグ・表紙 (カバーのある最新巻)・`search_text` (pg_trgm の GIN) | 一覧・検索・チップの件数・新刊。`openbd_test_series` と `openbd_test_books` のトリガーで同期する (036 の記録では親シリーズ 8,493件、49MB) |

- RLS を有効にし、anon / authenticated は読むだけ。書き込みはトリガー (SECURITY DEFINER) だけ

---

## 5. 検索の流れ (さがす画面)

```mermaid
sequenceDiagram
  participant U as ブラウザ
  participant P as Server Component /search
  participant R as Route Handler<br>/api/search
  participant DB as Supabase
  U->>P: URL を開く、または検索条件を変更する
  P->>P: URL のクエリから検索条件を読む
  par 並列
    P->>DB: search_series (最初の48件・全体件数)
    P->>DB: facet_counts (検索語・著者によるタグ件数)
  end
  P-->>U: 検索結果と絞り込みの画面
  U->>R: 「さらに見る」で検索条件と offset を渡す
  R->>DB: search_series (次の48件・全体件数)
  R-->>U: cards と total
```

- ヘッダーの検索入力は300ms待ってから URL に反映する。タグ・並び順・表示の切り替えは URL へのリンクで行う
- ページと API は同じ [検索条件の読み取り処理](../src/features/search/params.ts) を使う。検索時に LLM や埋め込みを使わない

---

## 6. 描画方式とキャッシュ

| ルート | 方式 | キャッシュ / 再検証 |
|---|---|---|
| `/` | 新刊・カレンダー・おすすめを Suspense で分けて描画 | `recent_releases` の候補を `hours` でキャッシュ。新作・新刊はリクエストごとに候補から選び、カレンダーは日付順で表示。個人向けのおすすめ結果は共有キャッシュに入れない |
| `/search` | URL の条件で Server Component が描画。「さらに見る」だけはクライアントから `/api/search` を呼ぶ | 検索結果と条件別のタグ件数は `minutes`。条件なしのタグ件数は `hours` |
| `/series/[id]` | 作品情報を描き、似ているシリーズとお気に入り・読了の状態を Suspense で分ける | 作品情報と類似候補は `hours` (タグ `series` と `series:{id}`)。お気に入り・読了の状態は Cookie を使ってサーバーで取得し、共有キャッシュに入れない |
| `/auth` | フォームを表示し、URL の `next` を読み込む部分を Suspense で分ける | 認証処理は Server Actions |
| `/account` | 動的 (ログイン必須) | キャッシュしない |

- パイプラインで作品データを更新したら、`POST /api/revalidate` (ヘッダー `x-revalidate-secret`) に `{"tags":["series"]}` を送る。`revalidateTag(tag, "max")` で関連キャッシュを古い状態にし、次のアクセスをきっかけに再検証する。再検証中は古い内容が表示されることがある
- **Cache Components** を使い、Cookie や URL のクエリなど、リクエスト時に必要な値を読む部分は Suspense で分けている。キャッシュタグと期間は [検索のクエリ](../src/features/search/queries.ts) と [作品のクエリ](../src/features/series/queries.ts) を参照
- 詳細ページは `generateMetadata` で OGP を出す (表紙、タグライン)

---

## 7. 認証

- `@supabase/ssr` (0.12) の Cookie セッションを使う。`src/proxy.ts` でトークンを更新し、`/account` に未ログインで来たら `/auth?next=` に移動させる
- サーバー側でユーザーを判定するときは `supabase.auth.getClaims()` を使う (JWT の署名を検証する。Supabase の推奨)。`getSession()` の結果は信用しない
- ページ側でも、毎回ユーザーを判定し直す (proxy だけに頼らない。`/account` はページの中でも未ログインなら移動させる)
- ログイン後の戻り先 (`next`) は、サイトの中のパスだけを許す (外部のサイトへの移動を防ぐ)
- ログインに失敗したときは、メールアドレスとパスワードのどちらが違うかを教えない
- サインアップ時の `display_name` は `raw_user_meta_data` に入れる。今ある trigger `handle_new_user` がそのまま使える

---

## 8. ベクトル移行と 3072 のバックアップ

以下は移行時の設計と作業記録。このリポジトリのセットアップや本番 DB の作業手順には、現在の環境と元リポジトリの資料を使う。

### 8.1 3072次元のバックアップ (新しく追加した要件)

| 項目 | 内容 |
|---|---|
| いつ取るか | **migration 032 の前**に DB から新しく取り出す。2026-07 の `facets.npz` はその後の更新が入っていない可能性があるので、正本としては使わない |
| 形式 | 観点ごとの `.npy` (float32、8,204 × 3072、各約100MB) + `manifest.json` (series_id の並び、取り出した日時、モデル名、次元数、`*_text` の sha256、各ファイルの sha256) |
| 作り方 | 元リポジトリに `scripts/backup_aspect_3072.py` を作る (読み取りだけ) |
| 置き場所 | **ローカルだけ**: `backend/backups/aspect_3072_20261015_094928/` (582MB、gitignore 済み。2026-10-15 に取得・照合済み) (§12-3) |
| 確かめ方 | 書き戻せるかを確認する。ランダムな100件で、DB の値とバックアップの cos が 1.0 になることを確かめる |
| 戻し方 | `restore_aspect_3072.py` で `vector(3072)` 列に書き戻す (手順だけ用意しておく) |

DB の中の旧 3072 列そのものも、本番を切り替えて1週間は消さずに残す (決定 §10-7)。そのため、ロールバックの手段は2段階になる:
1. **1週間以内**: 旧列がまだ DB にある
2. **それ以降**: ファイルのバックアップから書き戻す

Supabase の自動の日次バックアップ (Pro は7日分) は長く保管する用途には使えないので、当てにしない。

### 8.2 移行の手順

| 順 | 実行するもの (元リポジトリ `backend/`) | DB への影響 |
|---|---|---|
| 1 | `scripts.backup_aspect_3072` (取得 → 保存 → 抜き取り照合) | 読むだけ |
| 2 | `migrations/032_aspect_embeddings_1536.sql` を SQL Editor で実行 | 1536 列の追加 (即時)、`set_updated_at()` に抜け道を追加、バッチ変換関数の作成 |
| 3 | `scripts.migrate_aspect_1536` (dry-run。`--check-truncation 5` も) | 読むだけ (OpenAI API を数十回分使う) |
| 4 | `scripts.migrate_aspect_1536 --apply` | 1536 列への書き込み。200件ずつ、1回1トランザクション。`updated_at` は動かさない |
| 5 | `scripts.migrate_aspect_1536 --verify` | 読むだけ |
| 6 | `migrations/033_aspect_hnsw_1536.sql` (まるごと実行) | HNSW × 6 を作成。SQL Editor はトランザクションで包むので CONCURRENTLY は使えない。8,204件なら数分以内で終わり、その間は書き込みだけが待たされる |
| 7 | 034: 自然言語検索の RPC (`search_semantic`) | 関数の作成 ✅ (自然言語検索をやめたので使わない) |
| 8 | `scripts.compare_search_parity` で現行と比較 (§9) | 読むだけ。自然言語検索は平均 93% / 最小 85% ✅ (やめる前の記録) |
| 9 | 035: `series_vectors` (トリガーで同期) と、その場で計算する `similar_series` / `recommend_series` / `recommend_for_me` | 表 (約151MB) とトリガー・関数の作成 ✅。似ているシリーズ p95 0.32秒 |
| 10 | (欠番。結果を保存する案はやめた) | — |
| 11 | Next.js を本番に出す → VPS を止める | — |
| 12 | 1週間様子を見る | — |
| 13 | 036: 旧 3072 列を DROP、`*_1536` を `*_embedding` にリネーム、RPC を作り直す (同じトランザクションで) | 列の削除 |
| 14 | `VACUUM FULL openbd_test_series` (アクセスの少ない時間に) | 容量を戻す。実行中はテーブルがロックされる |

- 破壊的な操作 (13, 14) は、CLAUDE.md の規約どおり dry-run → 確認 → 実行の順で行う
- **`updated_at` を動かさない理由**: 変換の UPDATE で全件の `updated_at` が更新されると、エンリッチの `--skip-updated-since` による再開が使えなくなる。032 で `set_updated_at()` に「`app.skip_updated_at = on` のときは何もしない」分岐を足し、バッチ関数の中だけでこのフラグを立てる
- パイプライン側の `collect_aspect_embeddings.py` などは、4 が終わった時点で `*_1536` 列に `dimensions=1536` で書き込むように直す。旧列には書き込まない

---

## 9. 精度比較の仕組み

- 元リポジトリの `scripts/compare_search_parity.py` (読み取りだけ) で、今の実装 (3072・全件) と RPC の結果の一致率を測った
- 自然言語検索をやめ、似ているシリーズのルールも変えたので、今後は使わない。比べた記録は `backend/cache/parity_*.json` に残っている
- 似ているシリーズの新しいルールは、手元で同じルールを計算した結果と `similar_series` の結果を比べて確かめた (40作品で 100% 一致)

---

## 10. 非機能の実現方法

| 要件 | 実現方法 |
|---|---|
| 性能 | 計算に使うデータを細いテーブルに分け、メモリに収める。RPC 1往復、ISR、Suspense によるストリーミング |
| コスト | アプリから有料 API を呼ばない。入力に合わせた絞り込みは 300ms 待ってから送る |
| セキュリティ | service key をアプリで使わない、RLS、`server-only`、環境変数を zod で検証、revalidate はシークレット必須 |
| 観測 | おすすめの計算に失敗した場合はログに出す。RPC 時間と件数の構造化ログ・性能監視は検討事項 |
| 型の安全 | アプリ側の型でカードなどの形を定義している。DB スキーマの型生成と RPC の型検査は検討事項 |
| テスト | Vitest (URL クエリ ⇄ 条件の変換、日付の表示)、Playwright (検索 → 詳細 → お気に入り) |

---

## 11. 環境変数

| 変数 | 公開範囲 | 用途 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 公開 | 接続先のプロジェクト URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 公開 | publishable キー、または既存環境の legacy anon キー |
| `REVALIDATE_SECRET` | サーバーだけ | パイプラインからの再検証 |
| `NEXT_PUBLIC_UI_VARIANT` | 公開 (ビルド時に埋め込み) | 見た目の版。`cover` = 書影あり (既定) / `nocover` = 書影なし ([画面設計 §8](ui-design.md#8-2つの版-書影あり--書影なし-2026-10-16)) |

---

## 12. 移行時の検討事項

| # | 論点 | 選択肢 | 推奨 |
|---|---|---|---|
| 1 | デザインの方向性 | — | ✅ **claude.ai Design の案 A「グリッド」に決定**。デザインにない機能の扱いは ui-design.md §4 と §7 で決める |
| 2 | 旧版の有料 API 向けレート制限 | — | 自然言語検索の取りやめで課金対策は対象外。DB の負荷対策は別の論点 |
| 3 | 3072 のバックアップをどこに置くか | — | ✅ ローカルだけ。旧列は DB にも切り替えの1週間後まで残るので、その間は2か所にある |
| 4 | Next.js の版とパッケージマネージャー | — | ✅ Next.js 16.4.1 (App Router、Cache Components)、React 19.3。パッケージマネージャーは npm (pnpm が入っていなかったので、ツールを増やさないため)。依存のバージョンはすべて固定 |
| 5 | ホームのランダム表示 | — | ✅ 「新作・新刊」は、最近30日に発売された作品からリクエストごとにランダムに選ぶ。候補の取得だけをキャッシュする |
| 6 | 使わなくなった HNSW 6本 (約330MB) と `search_semantic` | A: 消す (メモリの余裕が増える) / B: 残す (将来ベクトル検索を戻すときにすぐ使える) | ⏳ 確認待ち |
