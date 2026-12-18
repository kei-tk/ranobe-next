"use client";

import { X } from "lucide-react";

import { SEARCH_CONTROLS_ID, SKIP_TARGET_CLASS } from "@/components/common/skip-targets";
import { Button } from "@/components/ui/button";
import { VIEW_OPTIONS, parseSearchState, selectedTags, toggleTag, type SearchState } from "@/features/search/params";
import { cn } from "@/lib/utils";

import { SearchLink, useSearchNavigation } from "./search-navigation";

// さがすの見出し・条件の切り替え・選んだタグ。条件は SearchNavigation から受け取り、押した先の条件をすぐに映す

function titleOf(s: SearchState) {
  if (s.q) return `「${s.q}」の検索結果`;
  if (s.author) return `${s.author} の作品`;
  if (selectedTags(s).length) return "タグで絞り込み";
  return "すべてのシリーズ";
}

export function SearchTitle() {
  const { state } = useSearchNavigation();
  return <h1 className="m-0 text-[34px]">{titleOf(state)}</h1>;
}

// 2〜3択の切り替え (Segmented)。URL を書き換えるリンクにしているので、JavaScript が無くても動く
function Segmented<T extends string>({
  label,
  value,
  options,
  next,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  next: (v: T) => SearchState;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div role="group" aria-label={label} className="inline-flex border border-border">
        {options.map((o, i) => (
          <SearchLink
            key={o.value}
            next={next(o.value)}
            aria-current={o.value === value ? "true" : undefined}
            className={cn(
              "px-3 py-[7px] text-[13px] no-underline transition-colors",
              i > 0 && "border-l border-border",
              o.value === value ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent",
            )}
          >
            {o.label}
          </SearchLink>
        ))}
      </div>
    </div>
  );
}

export function SearchControls() {
  const { state } = useSearchNavigation();
  const hasFilter = Boolean(state.q || state.author || selectedTags(state).length);
  return (
    <div
      id={SEARCH_CONTROLS_ID}
      role="group"
      aria-label="検索条件の切り替え"
      tabIndex={-1}
      className={cn("flex flex-wrap items-center gap-x-6 gap-y-3 border-b-2 border-border py-3", SKIP_TARGET_CLASS)}
    >
      <Segmented
        label="複数タグの条件"
        value={state.mode}
        options={[
          { value: "and", label: "すべて含む（AND）" },
          { value: "or", label: "いずれか（OR）" },
        ]}
        next={(mode) => ({ ...state, mode })}
      />
      <Segmented
        label="並び順"
        value={state.sort}
        options={[
          { value: "new", label: "新しい順" },
          { value: "popularity", label: "人気順" },
          { value: "title", label: "タイトル順" },
        ]}
        next={(sort) => ({ ...state, sort })}
      />
      <Segmented
        label="表示"
        value={state.view}
        options={VIEW_OPTIONS}
        next={(view) => ({ ...state, view })}
      />
      {hasFilter ? (
        <Button asChild variant="ghost" className="ml-auto px-1">
          <SearchLink next={parseSearchState({ view: state.view })}>条件をリセット</SearchLink>
        </Button>
      ) : null}
    </div>
  );
}

// 「すべて含む：〇〇 ×」(選んだタグを外せる)
export function SelectedTags() {
  const { state } = useSearchNavigation();
  const tags = selectedTags(state);
  if (!tags.length && !state.author) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {state.author ? (
        <SearchLink
          next={{ ...state, author: "" }}
          className="inline-flex items-center gap-1.5 bg-accent-tint py-1 pr-2 pl-2.5 text-xs text-accent-tint-foreground no-underline hover:bg-[color-mix(in_srgb,var(--brand)_18%,transparent)]"
        >
          著者: {state.author}
          <X className="size-3" aria-label="外す" />
        </SearchLink>
      ) : null}
      {tags.length ? (
        <span className="text-xs text-muted-foreground">{state.mode === "and" ? "すべて含む：" : "いずれかを含む："}</span>
      ) : null}
      {tags.map(({ category, tag }) => (
        <SearchLink
          key={`${category}:${tag}`}
          next={toggleTag(state, category, tag)}
          className="inline-flex items-center gap-1.5 bg-accent-tint py-1 pr-2 pl-2.5 text-xs text-accent-tint-foreground no-underline hover:bg-[color-mix(in_srgb,var(--brand)_18%,transparent)]"
        >
          {tag}
          <X className="size-3" aria-label="外す" />
        </SearchLink>
      ))}
    </div>
  );
}
