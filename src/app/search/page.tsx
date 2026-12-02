import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SkeletonLine } from "@/components/common/loading";
import { FacetTable, FacetTableSkeleton } from "@/components/search/facet-table";
import { ResultsView } from "@/components/search/results-view";
import { SearchControls, SelectedTags } from "@/components/search/search-controls";
import { SeriesGridSkeleton } from "@/components/series/series-card";
import { SeriesListSkeleton } from "@/components/series/series-list";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DEFAULT_VIEW,
  parseSearchState,
  searchHref,
  selectedTags,
  toQueryString,
  type SearchState,
  type ViewKey,
} from "@/features/search/params";
import { facetCounts, searchSeries, type FacetCount, type SearchResult } from "@/features/search/queries";
import { getAllTagCounts } from "@/features/series/queries";

export const metadata: Metadata = { title: "さがす" };

// さがす (docs/ui-design.md §3.2)。条件はすべて URL クエリに持ち、変わるたびにサーバーで描き直す
export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchBody searchParams={searchParams} />
    </Suspense>
  );
}

function titleOf(s: SearchState) {
  if (s.q) return `「${s.q}」の検索結果`;
  if (s.author) return `${s.author} の作品`;
  if (selectedTags(s).length) return "タグで絞り込み";
  return "すべてのシリーズ";
}

async function SearchBody({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const state = parseSearchState(await searchParams);
  const key = toQueryString(state);
  // 検索結果は待たずに始めておき、件数と結果の2か所で同じ1回の問い合わせを使う
  const result = searchSeries(state, 0);
  // タグの一覧は条件によらず同じで、長くキャッシュしているので待ってよい
  const allTags = await getAllTagCounts();

  // 遅い問い合わせを待つ部分は、条件ごとに key を変えて新しい Suspense にする。
  // そうしないとページの移動 (トランジション) がそこまで待ち、押したタグや入力した語が画面に出るのが遅れる
  //   チップの件数: 入力した語と著者で変わる (タグや並び順だけの変更では key が同じなので、前の表を出したまま差し替える)
  //   件数・結果: 条件すべてで変わる
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Suspense key={key} fallback={<SkeletonLine className="h-4" width="w-12" />}>
          <ResultCount result={result} />
        </Suspense>
        <h1 className="m-0 text-[34px]">{titleOf(state)}</h1>
      </div>

      <div className="flex flex-col">
        <Suspense
          key={`${state.q}\u0000${state.author}`}
          fallback={<FacetTable state={state} counts={null} allTags={allTags} />}
        >
          <Facets state={state} allTags={allTags} />
        </Suspense>
        <SearchControls state={state} />
      </div>

      <SelectedTags state={state} />

      <Suspense key={key} fallback={<ResultsSkeleton view={state.view} />}>
        <Results state={state} result={result} resultKey={key} />
      </Suspense>
    </div>
  );
}

async function Facets({ state, allTags }: { state: SearchState; allTags: FacetCount[] }) {
  return <FacetTable state={state} counts={await facetCounts(state.q, state.author)} allTags={allTags} />;
}

async function ResultCount({ result }: { result: Promise<SearchResult> }) {
  const { total } = await result;
  return <span className="text-xs text-muted-foreground">{total.toLocaleString()}件</span>;
}

async function Results({
  state,
  result,
  resultKey,
}: {
  state: SearchState;
  result: Promise<SearchResult>;
  resultKey: string;
}) {
  const { cards, total } = await result;
  if (total === 0) {
    return (
      <div className="flex flex-col items-start gap-3 py-10">
        <span className="text-lg font-extrabold">該当するシリーズが見つかりませんでした</span>
        <span className="text-[13px] text-muted-foreground">
          タグを減らすか、条件を「いずれか（OR）」にしてみてください。
        </span>
        <Button asChild variant="outline">
          <Link href={searchHref({ view: state.view })}>条件をリセット</Link>
        </Button>
      </div>
    );
  }
  // 条件が変わったら「さらに見る」で読んだ分を捨てる
  return <ResultsView key={resultKey} state={state} initial={cards} total={total} />;
}

// 結果の読み込み中の枠。選んでいる表示 (書影 / リスト / あらすじ / カード / 表) と同じ形にする
function ResultsSkeleton({ view }: { view: ViewKey }) {
  if (view === "cover") return <SeriesGridSkeleton variant="cover" count={18} />;
  if (view === "list") return <SeriesGridSkeleton variant="list" count={12} />;
  return <SeriesListSkeleton layout={view} count={view === "syn" ? 6 : 12} />;
}

// 最初に開いたときの枠 (条件を URL から読む前)。表示は初期値の形で出す
function SearchSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <SkeletonLine className="h-4" width="w-12" />
        <SkeletonLine className="h-11" width="w-64 max-w-full" />
      </div>
      <div className="flex flex-col">
        <FacetTableSkeleton />
        <div aria-hidden className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b-2 border-border py-3">
          <Skeleton className="h-[34px] w-[230px]" />
          <Skeleton className="h-[34px] w-[250px]" />
          <Skeleton className="h-[34px] w-[120px]" />
        </div>
      </div>
      <ResultsSkeleton view={DEFAULT_VIEW} />
    </div>
  );
}
