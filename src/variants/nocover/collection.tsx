import { SeriesList, SeriesListSkeleton } from "@/components/series/series-list";
import type { CardWithReason } from "@/features/series/types";

import type { CollectionKind } from "../types";

// 書影なしの版の作品の並べ方: どこでもあらすじ型
export function SeriesCollection({ cards }: { cards: CardWithReason[]; kind: CollectionKind }) {
  return <SeriesList cards={cards} layout="syn" />;
}

export function SeriesCollectionSkeleton({ count }: { kind: CollectionKind; count: number }) {
  return <SeriesListSkeleton layout="syn" count={count} />;
}
