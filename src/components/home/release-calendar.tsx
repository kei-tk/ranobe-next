import { SkipLink } from "@/components/common/skip-link";
import { HOME_TOP_ID } from "@/components/common/skip-targets";
import { SeriesList, SeriesListSkeleton } from "@/components/series/series-list";
import type { SeriesCard } from "@/features/series/types";
import { variant } from "@/variants";

// 新刊カレンダー (目録型の表。書影ありの版だけ書影の列を出す)。候補は数十〜100件なので、全件を一覧の中だけでスクロールさせる。
// 見出しと名前の付いた section はホーム (app/page.tsx) の側にある (読み込み中も同じ飛び先にするため)
export function ReleaseCalendar({ cards }: { cards: SeriesCard[] }) {
  return (
    <div className="flex flex-col gap-5">
      <Heading note={`${cards.length}シリーズ`} />
      <div>
        {/* 表の前と後ろの両方に置く。前だけだと最後まで見た人が、後ろだけだと着いたばかりの人が、100件を通らないと戻れない */}
        <BackToTop />
        <SeriesList cards={cards} layout="table" lead="date" showCover={variant.CALENDAR_SHOWS_COVER} scroll />
        <BackToTop />
      </div>
    </div>
  );
}

// 高さ 0 の箱に入れて、表の位置を動かさない (リンクはフォーカスが来たときだけ、この位置に重ねて出る)
function BackToTop() {
  return (
    <div className="relative">
      <SkipLink targetId={HOME_TOP_ID}>ページの先頭へ戻る</SkipLink>
    </div>
  );
}

function Heading({ note }: { note: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-4 border-t-2 border-foreground pt-3.5">
      <h2 className="m-0 text-[26px]">新刊カレンダー</h2>
      <span className="text-xs text-muted-foreground">{note}</span>
    </div>
  );
}

// 読み込み中の枠。本物は高さ 480px で止めて中だけをスクロールさせるので、行の数をそれに近い高さにする
// (書影の列があると1行が高い)
export function ReleaseCalendarSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Heading note={<span className="inline-block h-3 w-16 bg-muted align-middle motion-safe:animate-pulse" />} />
      <SeriesListSkeleton layout="table" lead="date" showCover={variant.CALENDAR_SHOWS_COVER} count={variant.CALENDAR_SHOWS_COVER ? 5 : 7} />
    </div>
  );
}
