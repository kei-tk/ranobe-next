import type { CardWithReason } from "@/features/series/types";
import { variant } from "@/variants";

// あなたへのおすすめの中身。cards が null なら計算の失敗、空ならまだ記録が無い
export function RecommendationList({ cards }: { cards: CardWithReason[] | null }) {
  if (cards === null) {
    return (
      <p className="text-sm text-muted-foreground">
        おすすめを読み込めませんでした。少し待ってから再読み込みしてください。
      </p>
    );
  }
  if (!cards.length) {
    return (
      <p className="text-sm text-muted-foreground">
        作品の詳細ページで「お気に入りに追加」「読み終わった」を押すと、ここにおすすめが表示されます。
      </p>
    );
  }
  return <variant.SeriesCollection cards={cards} kind="recommend" />;
}
