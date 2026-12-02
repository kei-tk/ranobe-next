import { Suspense } from "react";

import { Loading, SkeletonLine } from "@/components/common/loading";
import {
  Credits,
  Library,
  LibrarySkeleton,
  SubHeading,
  SynopsisSkeleton,
  TagTable,
  TagTableSkeleton,
  Volumes,
} from "@/components/series/detail-parts";
import type { SeriesDetail, Volume } from "@/features/series/types";
import { formatDotDate } from "@/lib/format";

import { VolumeTable, VolumeTableSkeleton } from "./volume-table";

// 書影なしの版の作品詳細 (design/mock-nocover「03 作品詳細」)
export const DETAIL_PAGE_CLASS = "flex flex-col gap-9";
export const SIMILAR_HEADING_CLASS = "m-0 text-[26px]";

// OGP にも書影を使わない
export function ogImages(): string[] | undefined {
  return undefined;
}

// 大きなタイトル → 数字の帯 (巻数・最新刊・レーベル) → ボタン → あらすじとタグの2列 → 巻一覧。
// 読み込み中の枠 (DetailSkeleton) も同じ並べ方にする
const TITLE_BLOCK = "flex max-w-[52em] flex-col gap-3";
const STATS = "m-0 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] border-t-2 border-b-2 border-t-foreground border-b-border";
const STAT_CELL = "mr-4 flex flex-col gap-1.5 border-r border-line pt-3.5 pr-4 pb-4 last:border-r-0";
const TWO_COLUMNS = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,380px),1fr))] gap-12";

export function DetailLayout({ series, volumes }: { series: SeriesDetail; volumes: Volume[] }) {
  const year = series.latest_published_date?.slice(0, 4);
  return (
    <>
      <div className={TITLE_BLOCK}>
        <h1 className="m-0 text-[clamp(30px,6vw,44px)] leading-[1.25] text-pretty">{series.series_title}</h1>
        <Credits series={series} className="text-base" />
      </div>

      <div className="flex flex-col gap-5">
        <dl className={STATS}>
          <Stat label="巻数" num={series.volume_count ? String(series.volume_count) : "—"} unit={series.volume_count ? "巻" : ""} />
          <Stat label="最新刊" num={formatDotDate(series.latest_published_date)} unit={year ?? ""} />
          <Stat label="レーベル" text={series.imprint ?? "—"} />
        </dl>
        <Suspense fallback={<LibrarySkeleton />}>
          <Library seriesId={series.series_id} />
        </Suspense>
      </div>

      <div className={TWO_COLUMNS}>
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
    <div className={STAT_CELL}>
      <dt className="text-[11px] tracking-[.06em] text-muted-foreground">{label}</dt>
      <dd className="m-0 flex min-h-11 items-baseline gap-1">
        {num ? <span className="text-[44px] leading-none font-extrabold tracking-[-.02em]">{num}</span> : null}
        {text ? <span className="text-2xl leading-[1.3] font-extrabold">{text}</span> : null}
        {unit ? <span className="text-[13px] font-bold text-muted-foreground">{unit}</span> : null}
      </dd>
    </div>
  );
}

// 読み込み中の枠。ページの外側と同じ間隔 (DETAIL_PAGE_CLASS) で並べる
export function DetailSkeleton() {
  return (
    <Loading className={DETAIL_PAGE_CLASS}>
      <div className={TITLE_BLOCK}>
        <SkeletonLine className="h-[clamp(38px,7.5vw,55px)]" width="w-3/4" />
        <SkeletonLine className="h-6" width="w-1/3" />
      </div>
      <div className="flex flex-col gap-5">
        <div className={STATS}>
          {["巻数", "最新刊", "レーベル"].map((label) => (
            <div key={label} className={STAT_CELL}>
              <span className="text-[11px] tracking-[.06em] text-muted-foreground">{label}</span>
              <SkeletonLine className="h-11" width="w-2/3" />
            </div>
          ))}
        </div>
        <LibrarySkeleton />
      </div>
      <div className={TWO_COLUMNS}>
        <div className="flex flex-col gap-2.5">
          <SubHeading>あらすじ</SubHeading>
          <SynopsisSkeleton lines={5} lineHeight="h-8" />
        </div>
        <div className="flex flex-col gap-2.5">
          <SubHeading>タグ</SubHeading>
          <TagTableSkeleton />
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        <SubHeading>巻一覧</SubHeading>
        <VolumeTableSkeleton rows={4} />
      </div>
    </Loading>
  );
}
