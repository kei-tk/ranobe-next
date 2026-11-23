import { SeriesList } from "@/components/series/series-list";
import type { SeriesCard } from "@/features/series/types";
import { variant } from "@/variants";

// 新刊カレンダー (目録型の表。書影ありの版だけ書影の列を出す)。候補は数十〜100件なので、全件を一覧の中だけでスクロールさせる
export function ReleaseCalendar({ cards }: { cards: SeriesCard[] }) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-t-2 border-foreground pt-3.5">
        <h2 className="m-0 text-[26px]">新刊カレンダー</h2>
        <span className="text-xs text-muted-foreground">{cards.length}シリーズ</span>
      </div>
      <SeriesList cards={cards} layout="table" lead="date" showCover={variant.CALENDAR_SHOWS_COVER} scroll />
    </section>
  );
}
