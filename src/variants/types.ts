import type { ComponentType } from "react";

import type { CardWithReason, SeriesDetail, Volume } from "@/features/series/types";

// 2つの版 (書影あり: cover/、書影なし: nocover/) が同じ形で用意するもの。どちらを使うかは variants/index.ts で決める。
// さがすの「表示」の選択肢は、クライアント部品からも読むので別 (variants/*/search.ts → features/search/params.ts)

// 作品を並べる場所
export type CollectionKind = "recommend" | "release" | "similar" | "library";

export type Variant = {
  // ホーム: 新作・新刊のランダム表示の件数
  RELEASE_COUNT: number;
  // ホーム: 新刊カレンダーの表に書影の列を出すか
  CALENDAR_SHOWS_COVER: boolean;
  // ホーム・似ているシリーズ・マイページの作品の並べ方
  SeriesCollection: ComponentType<{ cards: CardWithReason[]; kind: CollectionKind }>;
  // その読み込み中の枠 (SeriesCollection と同じ並べ方で count 件)
  SeriesCollectionSkeleton: ComponentType<{ kind: CollectionKind; count: number }>;
  // 作品詳細: ページ全体の余白・「似ているシリーズ」の見出し・本体の並べ方・OGP の画像
  DETAIL_PAGE_CLASS: string;
  SIMILAR_HEADING_CLASS: string;
  DetailLayout: ComponentType<{ series: SeriesDetail; volumes: Volume[] }>;
  DetailSkeleton: ComponentType;
  ogImages: (series: SeriesDetail) => string[] | undefined;
};
