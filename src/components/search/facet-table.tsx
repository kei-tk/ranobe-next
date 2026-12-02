import Link from "next/link";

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
// サブジャンルは 900 近くあるので、最初は件数の多い順に 30 個だけ出し、残りは「すべて表示」で開く
const VISIBLE: Record<Category, number> = { genre: 99, atmosphere: 99, sub_genre: 30 };

// 1つのカテゴリのチップの並び。選んだもの → 件数の多い順 (サブジャンルは件数の差が大きいので、多い順に並べないと探せない)。
// countOf が null (件数を数えている途中) なら、条件なしの件数で並べる。最初に出す数を超えた分は rest に入れる
export function facetChips(
  category: Category,
  allTags: FacetCount[],
  countOf: Map<string, number> | null,
  selected: string[],
): { visible: { tag: string; n: number }[]; rest: { tag: string; n: number }[] } {
  const tags = allTags
    .filter((t) => t.category === category)
    .map((t) => ({ tag: t.tag, n: countOf ? (countOf.get(`${category}:${t.tag}`) ?? 0) : t.n }))
    .sort((a, b) => Number(selected.includes(b.tag)) - Number(selected.includes(a.tag)) || b.n - a.n);
  return { visible: tags.slice(0, VISIBLE[category]), rest: tags.slice(VISIBLE[category]) };
}

// 絞り込みの表 (docs/ui-design.md §3.2)。チップの件数は「入力した語だけで絞った集合」で数えたもの。
// 一覧に出すタグの種類は、条件なしのときに存在するタグ (allTags) で決める (0件のチップも薄く出すため)
// counts が null のときは件数を数えている途中。条件なしの件数の順に並べ、数字は出さない
export function FacetTable({
  state,
  counts,
  allTags,
}: {
  state: SearchState;
  counts: FacetCount[] | null;
  allTags: FacetCount[];
}) {
  const countOf = counts ? new Map(counts.map((c) => [`${c.category}:${c.tag}`, c.n])) : null;

  return (
    <div className="flex flex-col border-t-2 border-foreground">
      {(Object.keys(LABELS) as Category[]).map((category) => {
        const selected = state[CATEGORY_KEYS[category]];
        const { visible, rest } = facetChips(category, allTags, countOf, selected);

        return (
          <div key={category} className="grid grid-cols-[110px_minmax(0,1fr)] items-start gap-4 border-b border-line py-3 max-sm:grid-cols-1 max-sm:gap-2">
            <div className="flex items-baseline gap-2 pt-[5px] text-[13px] font-extrabold">
              {LABELS[category]}
              {selected.length ? <span className="text-[11px] text-accent-text">{selected.length}件選択</span> : null}
            </div>
            <div className="flex flex-col gap-2">
              <ChipList state={state} category={category} tags={visible} selected={selected} showCount={countOf !== null} />
              {rest.length ? (
                <details className="group">
                  <summary className="w-fit cursor-pointer list-none text-[13px] font-extrabold text-accent-text hover:underline">
                    <span className="group-open:hidden">すべて表示 (ほか{rest.length}件)</span>
                    <span className="hidden group-open:inline">閉じる</span>
                  </summary>
                  <div className="pt-2">
                    <ChipList state={state} category={category} tags={rest} selected={selected} showCount={countOf !== null} />
                  </div>
                </details>
              ) : null}
            </div>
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
}: {
  state: SearchState;
  category: Category;
  tags: { tag: string; n: number }[];
  selected: string[];
  showCount: boolean;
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
        // 選んでいることは見えない文字で読み上げる (リンクに aria-pressed は付けられない)
        return (
          <Link
            key={tag}
            href={searchHref(toggleTag(state, category, tag))}
            scroll={false}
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
          </Link>
        );
      })}
    </div>
  );
}

// 読み込み中の枠 (docs/ui-design.md §2.4)。分類の名前は本物と同じ文字を出し、チップだけを帯にする。
// チップの高さは 13px の文字 + 上下の余白 5px + 枠 1px
const SKELETON_CHIPS: Record<Category, number> = { genre: 14, atmosphere: 12, sub_genre: 24 };
export function FacetTableSkeleton() {
  return (
    <Loading className="flex flex-col border-t-2 border-foreground">
      {(Object.keys(LABELS) as Category[]).map((category) => (
        <div
          key={category}
          className="grid grid-cols-[110px_minmax(0,1fr)] items-start gap-4 border-b border-line py-3 max-sm:grid-cols-1 max-sm:gap-2"
        >
          <div className="pt-[5px] text-[13px] font-extrabold">{LABELS[category]}</div>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: SKELETON_CHIPS[category] }, (_, i) => (
              <Skeleton key={i} className="h-[31px]" style={{ width: 52 + ((i * 7) % 5) * 12 }} />
            ))}
          </div>
        </div>
      ))}
    </Loading>
  );
}
