// 書影ありの版のホーム: 新作・新刊は12件。読み込み中の枠は横スクロールの1行 (SeriesRow) と同じ形
export const RELEASE_COUNT = 12;

export function ReleasesSkeleton({ count }: { count: number }) {
  return (
    <div className="flex gap-x-5 overflow-hidden pb-4" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex w-[156px] shrink-0 flex-col gap-2.5">
          <div className="aspect-[3/4] animate-pulse bg-muted" />
          <div className="h-4 w-3/4 animate-pulse bg-muted" />
        </div>
      ))}
    </div>
  );
}

// 新刊カレンダーの表に書影の列を出す
export const CALENDAR_SHOWS_COVER = true;
