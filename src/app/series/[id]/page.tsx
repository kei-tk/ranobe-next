import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { getSeriesDetail, getSimilarSeries } from "@/features/series/queries";
import type { SeriesCard } from "@/features/series/types";
import { pickRandom } from "@/lib/random";
import { variant } from "@/variants";

// 版 (書影あり / なし) で変わる部品は variants/ にある
const {
  DETAIL_PAGE_CLASS,
  DetailLayout,
  DetailSkeleton,
  SIMILAR_HEADING_CLASS,
  SeriesCollection,
  SeriesCollectionSkeleton,
  ogImages,
} = variant;

export async function generateMetadata({ params }: PageProps<"/series/[id]">): Promise<Metadata> {
  const detail = await getSeriesDetail((await params).id);
  if (!detail) return { title: "見つかりません" };
  const { series } = detail;
  const description = series.tagline ?? series.synopsis?.slice(0, 120) ?? undefined;
  return {
    title: series.series_title,
    description,
    openGraph: {
      title: series.series_title,
      description,
      images: ogImages(series),
    },
  };
}

// 作品詳細。作品の情報はキャッシュし、お気に入り・読了の状態だけをリクエストごとに描く
//   書影あり: docs/ui-design.md §3.3 (左に書影、右に情報)
//   書影なし: design/mock-nocover「03 作品詳細」(大きなタイトルと、巻数・最新刊・レーベルの帯)
export default function SeriesPage({ params }: PageProps<"/series/[id]">) {
  return (
    <div className={DETAIL_PAGE_CLASS}>
      <Button asChild variant="ghost" className="self-start px-1 text-foreground hover:text-accent-text">
        <Link href="/search">
          <ArrowLeft />
          検索結果に戻る
        </Link>
      </Button>
      <Suspense fallback={<DetailSkeleton />}>
        <SeriesBody params={params} />
      </Suspense>
    </div>
  );
}

async function SeriesBody({ params }: { params: PageProps<"/series/[id]">["params"] }) {
  const { id } = await params;
  const detail = await getSeriesDetail(id);
  if (!detail) notFound();
  const { series, volumes } = detail;

  return (
    <>
      <DetailLayout series={series} volumes={volumes} />
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-t-2 border-foreground pt-3.5">
          <h2 className={SIMILAR_HEADING_CLASS}>似ているシリーズ</h2>
          <span className="text-xs text-muted-foreground">他の作品のおすすめ</span>
        </div>
        <Suspense fallback={<SeriesCollectionSkeleton kind="similar" count={SIMILAR.shown} />}>
          <Similar base={series} />
        </Suspense>
      </section>
    </>
  );
}

// 似ているシリーズ: 似ている順の上位 pool 件の候補 (キャッシュ済み) から、表示のたびに shown 件を選び直す。
// 上位 fixed 件は毎回そのまま出し、残りはそれより下の候補から同じ確率で選ぶ (fixed: 0 なら全件をランダムに選ぶ)
const SIMILAR = { pool: 30, shown: 8, fixed: 0 } as const;

async function Similar({ base }: { base: SeriesCard }) {
  const candidates = await getSimilarSeries(base, SIMILAR.pool);
  if (!candidates.length) return <p className="text-sm text-muted-foreground">似ている作品が見つかりませんでした。</p>;
  // ランダムな値はリクエストごとに変わるので、ここから先はリクエストのたびに描くと Next.js に伝える
  await connection();
  const fixed = candidates.slice(0, SIMILAR.fixed);
  const picked = pickRandom(candidates.slice(SIMILAR.fixed), SIMILAR.shown - fixed.length);
  return <SeriesCollection cards={[...fixed, ...picked]} kind="similar" />;
}
