import { CoverImage } from "@/components/common/cover-image";
import { volumeLabel } from "@/components/series/detail-parts";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Volume } from "@/features/series/types";
import { formatLongDate } from "@/lib/format";
import { cn } from "@/lib/utils";

// 書影ありの版の巻一覧 (巻 | 書影 | タイトル | 発売日)。巻が多くても伸びないよう、一覧の中だけでスクロールする。
// 置かれる場所の幅で形を変える (書影の下の細い列では、発売日をタイトルの下に回す)。行を押すと版元ドットコムのページを開く
const GRID = "grid grid-cols-[36px_32px_minmax(0,1fr)] gap-3 @sm:grid-cols-[64px_40px_minmax(0,1fr)_110px] @sm:gap-5";

export function VolumeTable({ volumes }: { volumes: Volume[] }) {
  return (
    <div className="@container flex flex-col">
      <div
        className={cn(GRID, "border-t-2 border-b border-border py-2 text-[11px] tracking-[.06em] text-muted-foreground")}
        aria-hidden
      >
        <span>巻</span>
        <span>書影</span>
        <span>タイトル</span>
        <span className="hidden @sm:block">発売日</span>
      </div>
      {/* 高さを決めるのは中の Viewport なので、そちらに上限を付ける */}
      <ScrollArea className="[&>[data-slot=scroll-area-viewport]]:max-h-[480px]">
        <ol className="m-0 list-none p-0">
          {volumes.map((v) => (
            <li key={v.isbn}>
              <a
                href={`https://www.hanmoto.com/bd/isbn/${v.isbn}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(GRID, "items-baseline border-b border-line py-3 text-foreground no-underline hover:bg-accent")}
              >
                <span className="text-lg font-extrabold @sm:text-xl">{volumeLabel(v)}</span>
                <span className="self-start">
                  <CoverImage src={v.cover_image_url} alt={v.title ?? ""} sizes="40px" />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[14px] leading-[1.4] font-bold @sm:text-[15px]">{v.title}</span>
                  {v.hasSpecialEdition ? <span className="text-[11px] text-accent-text">特装版あり</span> : null}
                  <span className="text-xs text-muted-foreground @sm:hidden">{formatLongDate(v.published_date)}</span>
                </span>
                <span className="hidden text-[13px] @sm:block">{formatLongDate(v.published_date)}</span>
              </a>
            </li>
          ))}
        </ol>
      </ScrollArea>
    </div>
  );
}
