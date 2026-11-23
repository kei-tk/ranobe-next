// 書影なしの版のホーム: 新作・新刊はあらすじ型なので1件が大きく、デザインどおり6件。読み込み中の枠もあらすじ型の形
export const RELEASE_COUNT = 6;

export function ReleasesSkeleton({ count }: { count: number }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,440px),1fr))] gap-x-8" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2 border-t-2 border-border pt-[18px] pb-[22px]">
          <div className="h-6 w-3/4 animate-pulse bg-muted" />
          <div className="h-3 w-1/2 animate-pulse bg-muted" />
          <div className="h-16 animate-pulse bg-muted" />
        </div>
      ))}
    </div>
  );
}

// 新刊カレンダーの表に書影の列を出さない
export const CALENDAR_SHOWS_COVER = false;
