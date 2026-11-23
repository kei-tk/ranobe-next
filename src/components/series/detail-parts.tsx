import Link from "next/link";

import { LibraryActions } from "@/components/user/library-actions";
import { searchHref } from "@/features/search/params";
import type { SeriesCard, Volume } from "@/features/series/types";
import { getLibraryStatus } from "@/features/user/library";

// 作品詳細で、書影あり・なしの両方の版が使う部品

export function SubHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="m-0 text-[13px] tracking-[.08em]">{children}</h2>;
}

// 著者名 (押すとその著者の作品で検索) と イラスト
export function Credits({ series, className }: { series: SeriesCard; className: string }) {
  return (
    <span className={className}>
      {series.author ? (
        <Link href={searchHref({ author: series.author })} className="text-foreground hover:text-accent-text">
          {series.author}
        </Link>
      ) : null}
      {series.illustrator ? <span className="text-muted-foreground">　／ イラスト {series.illustrator}</span> : null}
    </span>
  );
}

// タグの表 (ジャンル / 雰囲気 / サブジャンル)。押すとそのタグで絞り込んだ「さがす」に移る
export function TagTable({ series }: { series: SeriesCard }) {
  const rows = [
    { label: "ジャンル", key: "genres", tags: series.genre_tags },
    { label: "雰囲気", key: "atmospheres", tags: series.atmosphere_tags },
    { label: "サブジャンル", key: "subGenres", tags: series.sub_genre_tags },
  ] as const;
  return (
    <dl className="m-0 flex flex-col border-t-2 border-border">
      {rows
        .filter((r) => r.tags.length)
        .map((r) => (
          <div key={r.key} className="grid grid-cols-[96px_minmax(0,1fr)] items-baseline gap-3 border-b border-line py-2.5">
            <dt className="text-xs text-muted-foreground">{r.label}</dt>
            <dd className="m-0 flex flex-wrap gap-1.5">
              {r.tags.map((t) => (
                <Link
                  key={t}
                  href={searchHref({ [r.key]: [t] })}
                  className="border border-brand px-2.5 py-[3px] text-[13px] text-accent-text no-underline hover:bg-accent-tint"
                >
                  {t}
                </Link>
              ))}
            </dd>
          </div>
        ))}
    </dl>
  );
}

export async function Library({ seriesId }: { seriesId: string }) {
  return <LibraryActions seriesId={seriesId} initial={await getLibraryStatus(seriesId)} />;
}

// 巻一覧の見出しと表 (表は版ごとに違うので children で受け取る)
export function Volumes({ count, children }: { count: number; children: React.ReactNode }) {
  if (!count) return null;
  return (
    <div className="flex flex-col gap-2.5">
      <SubHeading>巻一覧</SubHeading>
      {children}
    </div>
  );
}

// 巻表示: 「5」「5 1」(上下巻の番号付き) 「—」(巻数不明)
export function volumeLabel(v: Pick<Volume, "volume_number" | "volume_number_sub">) {
  return v.volume_number != null ? `${v.volume_number}${v.volume_number_sub ? ` ${v.volume_number_sub}` : ""}` : "—";
}
