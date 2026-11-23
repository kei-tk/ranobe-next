import { Suspense } from "react";

import { CoverImage } from "@/components/common/cover-image";
import { Credits, Library, SubHeading, TagTable, Volumes } from "@/components/series/detail-parts";
import type { SeriesDetail, Volume } from "@/features/series/types";
import { formatLongDate, formatVolumes } from "@/lib/format";

import { VolumeTable } from "./volume-table";

// 書影ありの版の作品詳細 (docs/ui-design.md §3.3)
export const DETAIL_PAGE_CLASS = "flex flex-col gap-12";
export const SIMILAR_HEADING_CLASS = "m-0 text-2xl";

// OGP にも書影を使う
export function ogImages(series: SeriesDetail) {
  return series.cover_image_url ? [series.cover_image_url] : undefined;
}

// 幅が狭いときは 書影 → 情報 → 巻一覧 の縦並び。
// md 以上では左の列に書影と巻一覧、右の列にメタ情報・タグ・ボタン・あらすじ (右の列は2行ぶんにまたがる)
export function DetailLayout({ series, volumes }: { series: SeriesDetail; volumes: Volume[] }) {
  return (
    <div className="grid grid-cols-1 items-start gap-10 md:grid-cols-[minmax(200px,280px)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-12">
      <div className="w-full max-w-[280px] min-w-[200px]">
        <CoverImage src={series.cover_image_url} alt={series.series_title} sizes="280px" preload />
      </div>
      <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-accent-text">
            {[series.imprint, formatVolumes(series.volume_count), `最新刊 ${formatLongDate(series.latest_published_date)}`]
              .filter(Boolean)
              .join(" ／ ")}
          </span>
          <h1 className="m-0 text-[34px] leading-[1.3] text-pretty">{series.series_title}</h1>
          <Credits series={series} className="text-[15px]" />
        </div>
        <TagTable series={series} />
        <Suspense fallback={<div className="h-9" aria-hidden />}>
          <Library seriesId={series.series_id} />
        </Suspense>
        {series.synopsis ? (
          <div className="flex flex-col gap-2.5">
            <SubHeading>あらすじ</SubHeading>
            <p className="m-0 max-w-[38em] text-[15px] leading-[1.95] text-pretty">{series.synopsis}</p>
          </div>
        ) : null}
      </div>
      <div className="min-w-0 md:col-start-1 md:row-start-2">
        <Volumes count={volumes.length}>
          <VolumeTable volumes={volumes} />
        </Volumes>
      </div>
    </div>
  );
}
