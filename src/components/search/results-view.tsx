"use client";

import { useState, useTransition } from "react";

import { FIRST_ROW, SeriesGrid } from "@/components/series/series-card";
import { SeriesList, SeriesListSkeleton } from "@/components/series/series-list";
import { Button } from "@/components/ui/button";
import { toQueryString, type SearchState } from "@/features/search/params";
import type { SeriesCard } from "@/features/series/types";

// 検索結果 (書影あり: 書影 / リスト、書影なし: あらすじ / カード / 表) と「さらに見る」。最初の48件はサーバーで描き、続きは /api/search から取る。
// 条件が変わると親が key を変えるので、ここの状態 (追加で読んだ分) もリセットされる
export function ResultsView({
  state,
  initial,
  total,
}: {
  state: SearchState;
  initial: SeriesCard[];
  total: number;
}) {
  const [cards, setCards] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function loadMore() {
    startTransition(async () => {
      setFailed(false);
      const qs = toQueryString(state);
      const res = await fetch(`/api/search${qs || "?"}${qs ? "&" : ""}offset=${cards.length}`);
      if (!res.ok) {
        setFailed(true);
        return;
      }
      const data: { cards: SeriesCard[] } = await res.json();
      // 途中でデータが更新されて重なっても、同じ作品を2回出さない
      setCards((prev) => {
        const seen = new Set(prev.map((c) => c.series_id));
        return [...prev, ...data.cards.filter((c) => !seen.has(c.series_id))];
      });
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {state.view === "cover" || state.view === "list" ? (
        <SeriesGrid
          cards={cards}
          variant={state.view}
          eagerCount={state.view === "cover" ? FIRST_ROW.cover : FIRST_ROW.card}
          // 続きを読み込んでいる間は、届く分の場所に読み込み中のカードを1行ぶん足しておく
          pendingCount={pending ? (state.view === "cover" ? FIRST_ROW.cover : FIRST_ROW.card) : 0}
        />
      ) : (
        <>
          <SeriesList
            cards={cards}
            layout={state.view}
            highlight={[...state.genres, ...state.atmospheres, ...state.subGenres]}
          />
          {pending ? <SeriesListSkeleton layout={state.view} count={state.view === "syn" ? 2 : 4} /> : null}
        </>
      )}
      {cards.length < total ? (
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={loadMore} disabled={pending}>
            {pending ? "読み込み中…" : `さらに見る (残り${total - cards.length}件)`}
          </Button>
          {failed ? <span className="text-[13px] text-accent-text">読み込めませんでした。もう一度お試しください</span> : null}
        </div>
      ) : null}
    </div>
  );
}

