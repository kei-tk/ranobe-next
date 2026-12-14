"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useEffect, useState, type ComponentProps, type MouseEvent, type ReactNode } from "react";

import { SkeletonLine } from "@/components/common/loading";
import { parseSearchState, searchHref, type SearchState } from "@/features/search/params";

import { ResultsSkeleton } from "./results-skeleton";

// さがすの条件を変える操作 (タグ・AND/OR・並び順・表示・選んだタグの ×・リセット) を、押した瞬間に画面へ映す。
// 条件はサーバーで描き直すので、押してから新しい画面が届くまで (本番で約 1 秒) 前の結果が残ってしまう。
// そこで押した先の条件を覚えておき、届くまでは押した先の見た目 (選んだタグ・読み込み中の結果) を出す

type Pending = {
  // 押したときの画面の条件
  from: string;
  // 続けて押したときの、途中で押した先 (そこへの移動が先に終わっても、最後に押した先を待ち続ける)
  via: string[];
  next: SearchState;
};

type SearchNavigationValue = {
  // 画面に出す条件。押した先の画面を待っている間は、押した先の条件
  state: SearchState;
  // 押した先の画面を待っている
  pending: boolean;
  go: (e: MouseEvent, next: SearchState) => void;
};

const SearchNavigationContext = createContext<SearchNavigationValue | null>(null);

// 新しいタブで開くなど、ブラウザに任せるクリック
function opensElsewhere(e: MouseEvent) {
  return e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
}

// ヘッダーの検索欄はこの画面の外 (レイアウト) にあるので、語を変えたことはこの関数で知らせてもらう。
// さがすの画面が開いていないときは何もしない
let startFromHeader: ((next: SearchState) => void) | null = null;
export function announceSearch(href: string) {
  startFromHeader?.(parseSearchState(new URLSearchParams(href.split("?")[1] ?? "")));
}

// state はサーバーが URL から読んだ今の条件
export function SearchNavigation({ state, children }: { state: SearchState; children: ReactNode }) {
  const router = useRouter();
  const [pending, setPending] = useState<Pending | null>(null);
  const current = searchHref(state);
  const target = pending ? searchHref(pending.next) : null;
  // 押した先に着いた、またはブラウザの「戻る」などで関係のない条件に移ったら、押したときの見た目は捨てる
  // (残すと、戻ったときに押したタグが選ばれたままに見える)
  const waiting = pending !== null && current !== target && (current === pending.from || pending.via.includes(current));
  if (pending && !waiting) setPending(null);
  const shown = waiting ? pending.next : state;

  // 押した先を覚える。今と同じ条件 (選ばれている並び順を押したなど) なら false
  function start(next: SearchState) {
    if (searchHref(next) === searchHref(shown)) return false;
    setPending(
      waiting && target ? { from: pending.from, via: [...pending.via, target], next } : { from: current, via: [], next },
    );
    return true;
  }

  function go(e: MouseEvent, next: SearchState) {
    if (opensElsewhere(e)) return;
    e.preventDefault();
    if (start(next)) router.push(searchHref(next), { scroll: false });
  }

  // 描くたびに最新の start に差し替える (中で使う「今の条件」が変わるため)
  useEffect(() => {
    startFromHeader = start;
    return () => {
      startFromHeader = null;
    };
  });

  return <SearchNavigationContext value={{ state: shown, pending: waiting, go }}>{children}</SearchNavigationContext>;
}

export function useSearchNavigation(): SearchNavigationValue {
  const value = use(SearchNavigationContext);
  if (!value) throw new Error("useSearchNavigation は SearchNavigation の中で使う");
  return value;
}

// 条件を変えるリンク。JavaScript が無いときや、新しいタブで開くときは、ふつうのリンクとして動く。
// next/link にしないのは、移る先が同じ「さがす」の画面で、先読みで取れる外枠はもう手元にあるため
export function SearchLink({ next, ...props }: { next: SearchState } & Omit<ComponentProps<"a">, "href" | "onClick">) {
  const { go } = useSearchNavigation();
  return <a {...props} href={searchHref(next)} onClick={(e) => go(e, next)} />;
}

// 押した先の画面を待っている間は、件数と結果を読み込み中の枠にする (前の条件の結果を見せない)
export function PendingCount({ children }: { children: ReactNode }) {
  const { pending } = useSearchNavigation();
  return pending ? <SkeletonLine className="h-4" width="w-12" /> : children;
}

export function PendingResults({ children }: { children: ReactNode }) {
  const { state, pending } = useSearchNavigation();
  return pending ? <ResultsSkeleton view={state.view} /> : children;
}
