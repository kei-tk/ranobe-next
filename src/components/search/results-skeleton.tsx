import { SeriesGridSkeleton } from "@/components/series/series-card";
import { SeriesListSkeleton } from "@/components/series/series-list";
import type { ViewKey } from "@/features/search/params";

// さがすの検索結果の読み込み中の枠 (docs/ui-design.md §2.4)。選んでいる表示 (書影 / リスト / あらすじ / カード / 表) と同じ形にする。
// 件数は、最初に見える範囲が埋まるだけ出す (書影は 9 枚 × 2 段、リストは 6 枚 × 2 段)
export function ResultsSkeleton({ view }: { view: ViewKey }) {
  if (view === "cover") return <SeriesGridSkeleton variant="cover" count={18} />;
  if (view === "list") return <SeriesGridSkeleton variant="list" count={12} />;
  return <SeriesListSkeleton layout={view} count={view === "syn" ? 6 : 12} />;
}
