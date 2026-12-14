"use client";

import { useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";

import { Loading } from "@/components/common/loading";
import { Skeleton } from "@/components/ui/skeleton";

import {
  CATEGORY_KEYS,
  searchHref,
  toggleTag,
  type Category,
  type SearchState,
} from "@/features/search/params";
import type { FacetCount } from "@/features/search/queries";
import { cn } from "@/lib/utils";

const LABELS: Record<Category, string> = { genre: "ジャンル", atmosphere: "雰囲気", sub_genre: "サブジャンル" };
// サブジャンルは 900 近くあるので、高さを決めた枠に入れて縦にスクロールさせる (ページが縦に伸びすぎないように)。
// 5 段と半分が見える高さにして、6 段目が途中で切れることで続きがあると分かるようにする (チップ 31px + 間 6px)
const SCROLL_BOX = "max-h-[200px] overflow-y-auto overscroll-contain";

// 1つのカテゴリのチップの並び。選んだもの → 件数の多い順 (サブジャンルは件数の差が大きいので、多い順に並べないと探せない)。
// countOf が null (件数を数えている途中) なら、条件なしの件数で並べる
export function facetChips(
  category: Category,
  allTags: FacetCount[],
  countOf: Map<string, number> | null,
  selected: string[],
): { tag: string; n: number }[] {
  return allTags
    .filter((t) => t.category === category)
    .map((t) => ({ tag: t.tag, n: countOf ? (countOf.get(`${category}:${t.tag}`) ?? 0) : t.n }))
    .sort((a, b) => Number(selected.includes(b.tag)) - Number(selected.includes(a.tag)) || b.n - a.n);
}

// 新しいタブで開くなど、ブラウザに任せるクリック
function opensElsewhere(e: MouseEvent) {
  return e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
}

// 絞り込みの表 (docs/ui-design.md §3.2)。チップの件数は「入力した語だけで絞った集合」で数えたもの。
// 一覧に出すタグの種類は、条件なしのときに存在するタグ (allTags) で決める (0件のチップも薄く出すため)
// counts が null のときは件数を数えている途中。条件なしの件数の順に並べ、数字は出さない
//
// 900 近いチップをサーバーで描くと、リンク先とクラス名がチップごとに送られ、タグを押すたびに 1MB を超えた。
// そこで、サーバーからはタグの名前と件数だけを受け取り、チップはブラウザで組み立てる
export function FacetTable({
  state,
  counts,
  allTags,
}: {
  state: SearchState;
  counts: FacetCount[] | null;
  allTags: FacetCount[];
}) {
  const router = useRouter();
  // 押したタグは、サーバーの応答を待たずに選んだ見た目にする。どの条件の画面で押したか (from) も覚えておく
  const [pressed, setPressed] = useState<{ from: string; next: SearchState } | null>(null);
  const current = searchHref(state);
  // 画面が別の条件に変わったら (移動が終わった・ブラウザで戻ったなど)、押したときの見た目は捨てる。
  // 残すと、「戻る」で元の条件に戻ったときに、押したタグが選ばれたままに見えてしまう
  if (pressed && pressed.from !== current) setPressed(null);
  const shown = pressed?.from === current ? pressed.next : state;
  const countOf = counts ? new Map(counts.map((c) => [`${c.category}:${c.tag}`, c.n])) : null;

  function press(e: MouseEvent, next: SearchState) {
    if (opensElsewhere(e)) return;
    e.preventDefault();
    setPressed({ from: current, next });
    router.push(searchHref(next), { scroll: false });
  }

  return (
    <div className="flex flex-col border-t-2 border-foreground">
      {(Object.keys(LABELS) as Category[]).map((category) => {
        const selected = shown[CATEGORY_KEYS[category]];
        const tags = facetChips(category, allTags, countOf, selected);
        const chips = (
          <ChipList state={shown} category={category} tags={tags} selected={selected} showCount={countOf !== null} onPress={press} />
        );

        return (
          <div key={category} className="grid grid-cols-[110px_minmax(0,1fr)] items-start gap-4 border-b border-line py-3 max-sm:grid-cols-1 max-sm:gap-2">
            <div className="flex items-baseline gap-2 pt-[5px] text-[13px] font-extrabold">
              {LABELS[category]}
              {selected.length ? <span className="text-[11px] text-accent-text">{selected.length}件選択</span> : null}
            </div>
            {category === "sub_genre" ? (
              // キーボードだけでもスクロールできるよう、枠そのものにもフォーカスできるようにする (Safari は自動では当てない)
              <div
                role="region"
                aria-label="サブジャンルのタグ一覧"
                tabIndex={0}
                className={cn(SCROLL_BOX, "focus-visible:outline-2 focus-visible:outline-ring")}
              >
                {chips}
              </div>
            ) : (
              chips
            )}
          </div>
        );
      })}
    </div>
  );
}

function ChipList({
  state,
  category,
  tags,
  selected,
  showCount,
  onPress,
}: {
  state: SearchState;
  category: Category;
  tags: { tag: string; n: number }[];
  selected: string[];
  showCount: boolean;
  onPress: (e: MouseEvent, next: SearchState) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map(({ tag, n }) => {
        const on = selected.includes(tag);
        const base = "inline-flex items-center gap-1.5 border px-2.5 py-[5px] text-[13px] no-underline transition-colors";
        // 0件のチップは押せない (選んでいるものは外せるように押せるまま)
        if (showCount && n === 0 && !on) {
          return (
            <span key={tag} aria-disabled className={cn(base, "border-chip-border text-foreground opacity-40")}>
              {tag}
              <span className="text-[11px] opacity-75">0</span>
            </span>
          );
        }
        // 選んでいることは見えない文字で読み上げる (リンクに aria-pressed は付けられない)。
        // next/link にしないのは、900 近いチップのそれぞれに先読みの監視が付いて重くなるため。
        // 移る先は同じ「さがす」の画面で、先読みで取れる外枠はもう手元にあるので、先読みしなくても遅くならない
        const next = toggleTag(state, category, tag);
        return (
          <a
            key={tag}
            href={searchHref(next)}
            onClick={(e) => onPress(e, next)}
            className={cn(
              base,
              on
                ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover"
                : "border-chip-border text-foreground hover:border-brand",
            )}
          >
            {tag}
            {/* 選んでいるチップの赤地では、薄くすると文字の濃さの差が足りなくなる (白のままで 4.7:1) */}
            {showCount ? <span className={cn("text-[11px]", !on && "opacity-75")}>{n}</span> : null}
            {on ? <span className="sr-only">選択中</span> : null}
          </a>
        );
      })}
    </div>
  );
}

// 読み込み中の枠 (docs/ui-design.md §2.4)。分類の名前は本物と同じ文字を出し、チップだけを帯にする。
// チップの高さは 13px の文字 + 上下の余白 5px + 枠 1px
const SKELETON_CHIPS: Record<Category, number> = { genre: 14, atmosphere: 12, sub_genre: 60 };
export function FacetTableSkeleton() {
  return (
    <Loading className="flex flex-col border-t-2 border-foreground">
      {(Object.keys(LABELS) as Category[]).map((category) => (
        <div
          key={category}
          className="grid grid-cols-[110px_minmax(0,1fr)] items-start gap-4 border-b border-line py-3 max-sm:grid-cols-1 max-sm:gap-2"
        >
          <div className="pt-[5px] text-[13px] font-extrabold">{LABELS[category]}</div>
          <div className={category === "sub_genre" ? cn(SCROLL_BOX, "overflow-y-hidden") : undefined}>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: SKELETON_CHIPS[category] }, (_, i) => (
                <Skeleton key={i} className="h-[31px]" style={{ width: 52 + ((i * 7) % 5) * 12 }} />
              ))}
            </div>
          </div>
        </div>
      ))}
    </Loading>
  );
}
