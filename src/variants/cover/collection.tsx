import { FIRST_ROW, SeriesGrid, SeriesGridSkeleton, SeriesRow, SeriesRowSkeleton } from "@/components/series/series-card";
import type { CardWithReason } from "@/features/series/types";

import type { CollectionKind } from "../types";

// 書影ありの版の作品の並べ方: 書影のカード (用途ごとに出す情報が違う)
const CARD_VARIANT = {
  recommend: "recommend",
  release: "release",
  similar: "similar",
  library: "list",
} as const;

// おすすめ・新作・似ているシリーズは横スクロールの1行にする
const ROW = new Set<CollectionKind>(["recommend", "release", "similar"]);
// ホームの上に出るもの。どちらが最初に見えるかはログイン状態で変わるので、両方の先頭をすぐ読み込む
const ABOVE_FOLD = new Set<CollectionKind>(["recommend", "release"]);

export function SeriesCollection({ cards, kind }: { cards: CardWithReason[]; kind: CollectionKind }) {
  if (ROW.has(kind)) {
    return <SeriesRow cards={cards} variant={CARD_VARIANT[kind]} eagerCount={ABOVE_FOLD.has(kind) ? FIRST_ROW.row : 0} />;
  }
  return <SeriesGrid cards={cards} variant={CARD_VARIANT[kind]} />;
}

// 読み込み中の枠も、同じ欄なら同じ並べ方・同じ種類のカードにする
export function SeriesCollectionSkeleton({ kind, count }: { kind: CollectionKind; count: number }) {
  if (ROW.has(kind)) return <SeriesRowSkeleton count={count} variant={CARD_VARIANT[kind]} />;
  return <SeriesGridSkeleton count={count} variant={CARD_VARIANT[kind]} />;
}
