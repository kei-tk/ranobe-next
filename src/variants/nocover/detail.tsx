import { Suspense } from "react";

import { Credits, Library, SubHeading, TagTable, Volumes } from "@/components/series/detail-parts";
import type { SeriesDetail, Volume } from "@/features/series/types";
import { formatDotDate } from "@/lib/format";

import { VolumeTable } from "./volume-table";

// 書影なしの版の作品詳細 (design/mock-nocover「03 作品詳細」)
export const DETAIL_PAGE_CLASS = "flex flex-col gap-9";
export const SIMILAR_HEADING_CLASS = "m-0 text-[26px]";

// OGP にも書影を使わない
export function ogImages(): string[] | undefined {
  return undefined;
}

// 大きなタイトル → 数字の帯 (巻数・最新刊・レーベル) → ボタン → あらすじとタグの2列 → 巻一覧
export function DetailLayout({ series, volumes }: { series: SeriesDetail; volumes: Volume[] }) {
  const year = series.latest_published_date?.slice(0, 4);
  return (
    <>
      <div className="flex max-w-[52em] flex-col gap-3">
        <h1 className="m-0 text-[clamp(30px,6vw,44px)] leading-[1.25] text-pretty">{series.series_title}</h1>
        <Credits series={series} className="text-base" />
      </div>

      <div className="flex flex-col gap-5">
        <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] border-t-2 border-b-2 border-t-foreground border-b-border">
          <Stat label="巻数" num={series.volume_count ? String(series.volume_count) : "—"} unit={series.volume_count ? "巻" : ""} />
          <Stat label="最新刊" num={formatDotDate(series.latest_published_date)} unit={year ?? ""} />
          <Stat label="レーベル" text={series.imprint ?? "—"} />
        </dl>
        <Suspense fallback={<div className="h-9" aria-hidden />}>
          <Library seriesId={series.series_id} />
        </Suspense>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,380px),1fr))] gap-12">
        <div className="flex flex-col gap-2.5">
          <SubHeading>あらすじ</SubHeading>
          <p className="m-0 max-w-[38em] text-base leading-[2] text-pretty">
            {series.synopsis ?? <span className="text-muted-foreground">あらすじは登録されていません。</span>}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <SubHeading>タグ</SubHeading>
          <TagTable series={series} />
        </div>
      </div>

      <Volumes count={volumes.length}>
        <VolumeTable volumes={volumes} />
      </Volumes>
    </>
  );
}

// 数字の帯の1マス
function Stat({ label, num, text, unit }: { label: string; num?: string; text?: string; unit?: string }) {
  return (
    <div className="mr-4 flex flex-col gap-1.5 border-r border-line pt-3.5 pr-4 pb-4 last:border-r-0">
      <dt className="text-[11px] tracking-[.06em] text-muted-foreground">{label}</dt>
      <dd className="m-0 flex min-h-11 items-baseline gap-1">
        {num ? <span className="text-[44px] leading-none font-extrabold tracking-[-.02em]">{num}</span> : null}
        {text ? <span className="text-2xl leading-[1.3] font-extrabold">{text}</span> : null}
        {unit ? <span className="text-[13px] font-bold text-muted-foreground">{unit}</span> : null}
      </dd>
    </div>
  );
}
