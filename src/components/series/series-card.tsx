import Link from "next/link";

import { CoverImage } from "@/components/common/cover-image";
import { Loading, SkeletonLine, lineWidth } from "@/components/common/loading";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { tagLine, type CardWithReason } from "@/features/series/types";
import { formatShortDate, formatVolumes } from "@/lib/format";
import { cn } from "@/lib/utils";

export type CardVariant = "recommend" | "release" | "list" | "cover" | "similar";

// 作品カード (docs/ui-design.md §2.1)。カード全体がリンクで、hover で文字を朱色にする
export function SeriesCardView({
  card,
  variant,
  eager = false,
}: {
  card: CardWithReason;
  variant: CardVariant;
  eager?: boolean;
}) {
  const href = `/series/${card.series_id}`;
  const releaseLine = `${formatShortDate(card.latest_published_date)} 発売 · ${formatVolumes(card.volume_count)}`;

  if (variant === "cover") {
    return (
      <Link href={href} title={card.series_title} className="group relative block overflow-hidden no-underline">
        <CoverImage
          src={card.cover_image_url}
          alt={card.series_title}
          sizes="(min-width: 1240px) 130px, 30vw"
          eager={eager}
        />
        {/* マウスを乗せると情報を重ねる。マウスの無い端末では下端に帯で常に出す */}
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-overlay p-2.5 text-left text-[#f3f2f2] transition-opacity duration-150",
            "[@media(hover:hover)]:inset-0 [@media(hover:hover)]:justify-end [@media(hover:hover)]:opacity-0",
            "[@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100",
          )}
        >
          <span className="line-clamp-2 text-[13px] leading-snug font-extrabold [@media(hover:none)]:line-clamp-1 [@media(hover:none)]:text-xs">
            {card.series_title}
          </span>
          <span className="text-[11px] [@media(hover:none)]:hidden">{card.author}</span>
          <span className="text-[10px] opacity-80">{releaseLine}</span>
        </div>
      </Link>
    );
  }

  return (
    <Link href={href} className="group flex min-w-0 flex-col gap-2.5 text-foreground no-underline">
      <CoverImage src={card.cover_image_url} alt={card.series_title} eager={eager} />
      <div className="flex flex-col gap-[3px]">
        {(variant === "recommend" || variant === "similar") && card.reason ? (
          <span className="text-[11px] leading-snug font-bold text-accent-text">{card.reason}</span>
        ) : null}
        <span className="line-clamp-2 text-sm leading-snug font-bold group-hover:text-accent-text">{card.series_title}</span>
        <span className="text-xs text-muted-foreground">{card.author}</span>
        {variant === "release" ? <span className="text-[11px] text-subtle-foreground">{releaseLine}</span> : null}
        {variant === "list" ? (
          <span className="line-clamp-2 text-[11px] text-subtle-foreground">{tagLine(card)}</span>
        ) : null}
      </div>
    </Link>
  );
}

// 1行に並ぶ最大の枚数 (本文の幅 1192px で計算)。画面の最初に見える行の書影は遅延読み込みしない
//   標準: (1192 + 20) / (156 + 20) → 6枚 / 書影ビュー: (1192 + 6) / (124 + 6) → 9枚
//   横スクロール: 幅を固定するので7枚目が途中まで見える → 7枚
export const FIRST_ROW = { card: 6, cover: 9, row: 7 } as const;

// 並べ方。読み込み中の枠も同じ値を使い、表示が入れ替わるときに位置がずれないようにする
const ROW = "flex gap-x-5 pb-4";
const ROW_ITEM = "w-[156px] shrink-0";
function gridClass(variant: CardVariant) {
  return cn(
    "grid",
    variant === "cover"
      ? "grid-cols-[repeat(auto-fill,minmax(124px,1fr))] gap-1.5"
      : "grid-cols-[repeat(auto-fill,minmax(156px,1fr))] gap-x-5 gap-y-8",
  );
}

// 横スクロールの1行 (ホームのおすすめ・新作)。件数が多くても縦に伸びないようにする
export function SeriesRow({
  cards,
  variant,
  eagerCount = 0,
}: {
  cards: CardWithReason[];
  variant: CardVariant;
  eagerCount?: number;
}) {
  return (
    <ScrollArea className="w-full">
      <div className={ROW}>
        {cards.map((c, i) => (
          <div key={c.series_id} className={ROW_ITEM}>
            <SeriesCardView card={c} variant={variant} eager={i < eagerCount} />
          </div>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}

// カードのグリッド (cardSize「標準」: 最小 156px、間隔 縦32 横20)。書影ビューは最小 124px、間隔 6
// eagerCount: 先頭から何枚をすぐ読み込むか (画面の上にあるグリッドだけで指定する)
// pendingCount: 続きを読み込んでいる間、末尾に足しておく読み込み中のカードの枚数 (さがすの「さらに見る」)
export function SeriesGrid({
  cards,
  variant,
  eagerCount = 0,
  pendingCount = 0,
}: {
  cards: CardWithReason[];
  variant: CardVariant;
  eagerCount?: number;
  pendingCount?: number;
}) {
  return (
    <div className={gridClass(variant)}>
      {cards.map((c, i) => (
        <SeriesCardView key={c.series_id} card={c} variant={variant} eager={i < eagerCount} />
      ))}
      {Array.from({ length: pendingCount }, (_, i) => (
        <SeriesCardSkeleton key={`pending-${i}`} variant={variant} index={i} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 読み込み中の枠 (docs/ui-design.md §2.4)。本物のカードと同じ大きさ・同じ行数にする
// ---------------------------------------------------------------------------

// カード1枚。文字の行の高さは SeriesCardView の文字の大きさ × 行の高さに合わせている
export function SeriesCardSkeleton({ variant, index = 0 }: { variant: CardVariant; index?: number }) {
  if (variant === "cover") return <Skeleton className="aspect-[3/4] w-full" />;
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <Skeleton className="aspect-[3/4] w-full" />
      <div className="flex flex-col gap-[3px]">
        {variant === "recommend" || variant === "similar" ? <SkeletonLine className="h-[15px]" width="w-2/3" /> : null}
        {/* 作品名は2行まで。2行目は短くして、文字が途中で終わっているように見せる */}
        <SkeletonLine className="h-[19px]" width={lineWidth(index)} />
        <SkeletonLine className="h-[19px]" width="w-1/2" />
        <SkeletonLine className="h-4" width="w-2/5" />
        {variant === "release" || variant === "list" ? <SkeletonLine className="h-[17px]" width="w-4/5" /> : null}
      </div>
    </div>
  );
}

// 横スクロールの1行の代わり。はみ出した分は隠す (読み込み中はスクロールさせない)
export function SeriesRowSkeleton({ count, variant }: { count: number; variant: CardVariant }) {
  return (
    <Loading className={cn(ROW, "overflow-hidden")}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={ROW_ITEM}>
          <SeriesCardSkeleton variant={variant} index={i} />
        </div>
      ))}
    </Loading>
  );
}

export function SeriesGridSkeleton({ count, variant }: { count: number; variant: CardVariant }) {
  return (
    <Loading className={gridClass(variant)}>
      {Array.from({ length: count }, (_, i) => (
        <SeriesCardSkeleton key={i} variant={variant} index={i} />
      ))}
    </Loading>
  );
}
