// supabase/seed.sql の架空の作品。結合テストと E2E で、この名前で作品を指す
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const SERIES = {
  starFall: { id: id(1), title: "星降る街の魔法使い" },
  academyDropout: { id: id(2), title: "魔法学園の落ちこぼれ" },
  swordKingdom: { id: id(3), title: "剣と恋の王国記" },
  detectiveClub: { id: id(4), title: "放課後の探偵部" },
  promise100: { id: id(5), title: "100%の約束" },
  spaceCook: { id: id(6), title: "宇宙船の料理人" },
  // 予約の巻しかない (発売前)
  upcomingOnly: { id: id(7), title: "来年の新作" },
  // 星降る街の魔法使い の子シリーズ
  starFallShorts: { id: id(8), title: "星降る街の魔法使い 短編集" },
  // 特装版だけのシリーズ
  starFallSpecial: { id: id(9), title: "星降る街の魔法使い 特装版" },
  dragonApothecary: { id: id(10), title: "竜と恋する薬師" },
  wanderingWitch: { id: id(11), title: "恋と魔法の放浪記" },
} as const;

// 一覧・検索に出す 8 作品を、発売済みの最新刊が新しい順に並べたもの
export const VISIBLE_BY_NEWEST = [
  SERIES.swordKingdom.title, // 2025-08-01
  SERIES.starFall.title, // 2025-03-10 (4巻は予約なので数えない)
  SERIES.detectiveClub.title, // 2025-01-15
  SERIES.academyDropout.title, // 2023-10-01
  SERIES.dragonApothecary.title, // 2023-08-01
  SERIES.promise100.title, // 2021-04-01
  SERIES.spaceCook.title, // 2020-07-01
  SERIES.wanderingWitch.title, // 2019-03-01
];

export const titles = (cards: { series_title: string }[]) => cards.map((c) => c.series_title);
