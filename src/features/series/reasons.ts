import "server-only";

import type { SeriesCard } from "./types";

// 「似ているシリーズ」「あなたへのおすすめ」に添える理由の文言。
// DB を使わない計算だけをここに置き、単体テストで確かめられるようにする (呼び出しは queries.ts)

type TagSource = Pick<SeriesCard, "author" | "genre_tags">;
type RecommendSource = Pick<SeriesCard, "series_title" | "author" | "genre_tags" | "sub_genre_tags">;
type RecommendTarget = Pick<SeriesCard, "author" | "genre_tags" | "sub_genre_tags">;

// 共通ジャンルを、作品数の少ない (珍しい) 順に並べる
export function rarestShared(a: string[], b: string[], counts: Map<string, number>, take: number): string[] {
  return a
    .filter((t) => b.includes(t))
    .sort((x, y) => (counts.get(x) ?? 0) - (counts.get(y) ?? 0))
    .slice(0, take);
}

// 似ているシリーズ: 珍しい共通ジャンルを2つまで。同じ著者なら先頭に「同じ著者」を付ける
export function similarReason(card: TagSource, base: TagSource, genreCounts: Map<string, number>): string {
  const tags = rarestShared(card.genre_tags, base.genre_tags, genreCounts, 2)
    .map((t) => `#${t}`)
    .join(" ");
  const sameAuthor = Boolean(card.author && card.author === base.author);
  return sameAuthor ? ["同じ著者", tags].filter(Boolean).join(" · ") : tags;
}

// あなたへのおすすめ: 元にした作品 (お気に入り・読了) との関係から、次の順で1つ選ぶ
//   1. 同じ著者の作品が元にある
//   2. 元の作品と共通するタグが2つ以上ある (作品数の少ない、珍しいタグを出す)
//   3. 元の作品に多いタグ (傾向)
export function recommendReason(
  card: RecommendTarget,
  sources: RecommendSource[],
  tagCounts: Map<string, number>,
): string | undefined {
  const sameAuthor = sources.find((s) => s.author && s.author === card.author);
  if (sameAuthor) return `『${shorten(sameAuthor.series_title)}』と同じ著者`;

  const sourceFreq = new Map<string, number>();
  for (const t of sources.flatMap((s) => [...s.genre_tags, ...s.sub_genre_tags])) {
    sourceFreq.set(t, (sourceFreq.get(t) ?? 0) + 1);
  }
  const tags = [...card.genre_tags, ...card.sub_genre_tags];
  const shared = tags
    .filter((t) => sourceFreq.has(t))
    .sort((a, b) => (tagCounts.get(a) ?? 0) - (tagCounts.get(b) ?? 0));
  if (shared.length >= 2) return `${hashTags(shared.slice(0, 2))} がお気に入りに近い`;

  const trend = tags.sort((a, b) => (sourceFreq.get(b) ?? 0) - (sourceFreq.get(a) ?? 0)).slice(0, 2);
  return trend.length ? `${hashTags(trend)} の傾向から` : undefined;
}

function hashTags(tags: string[]) {
  return tags.map((t) => `#${t}`).join(" ");
}

// 長い作品名は max 文字で切る。絵文字などの2文字分の文字を途中で切らないよう、Array.from で数える
export function shorten(title: string, max = 12): string {
  const chars = Array.from(title);
  return chars.length > max ? `${chars.slice(0, max).join("")}…` : title;
}
