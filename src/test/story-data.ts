// ストーリー (*.stories.tsx) で使う架空の作品データ。書影は .storybook/public/covers/ の絵 (文字の無い図形) を使う
import type { FacetCount } from "@/features/search/queries";
import type { CardWithReason, SeriesCard, Volume } from "@/features/series/types";

function card(n: number, over: Partial<CardWithReason>): CardWithReason {
  return {
    series_id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    series_title: `作品${n}`,
    author: "青木 空",
    illustrator: "白石 凪",
    imprint: "架空文庫",
    volume_count: 3,
    latest_published_date: "2026-11-20",
    popularity_score: 50,
    genre_tags: ["ファンタジー"],
    atmosphere_tags: ["ほのぼの"],
    sub_genre_tags: ["魔法", "学園"],
    cover_image_url: `/covers/${((n - 1) % 6) + 1}.svg`,
    synopsis: "星の降る街で、見習いの魔法使いが小さな願いを集めて回る。願いの数だけ街は明るくなり、少女は少しずつ大人になっていく。",
    ...over,
  };
}

export const CARDS: CardWithReason[] = [
  card(1, { series_title: "星降る街の魔法使い", volume_count: 5 }),
  card(2, {
    series_title: "魔法学園の落ちこぼれ",
    genre_tags: ["ファンタジー", "恋愛"],
    atmosphere_tags: ["コメディ"],
    sub_genre_tags: ["学園", "成り上がり"],
  }),
  card(3, {
    series_title: "剣と恋の王国記",
    author: "赤井 海",
    genre_tags: ["恋愛", "ファンタジー"],
    atmosphere_tags: ["シリアス"],
    sub_genre_tags: ["王宮", "騎士"],
    volume_count: 12,
    latest_published_date: "2026-11-10",
  }),
  card(4, {
    series_title: "放課後の探偵部",
    author: "黄瀬 森",
    genre_tags: ["ミステリー"],
    atmosphere_tags: ["ほのぼの"],
    sub_genre_tags: ["学園", "日常"],
    volume_count: 1,
  }),
  // 書影なし
  card(5, { series_title: "宇宙船の料理人", author: "紫野 星", genre_tags: ["SF"], cover_image_url: null, illustrator: null }),
  // 長いタイトル (2行で切れる)
  card(6, {
    series_title: "異世界の片隅で小さなパン屋を開いたら、なぜか魔王と勇者が毎朝並ぶようになりました",
    author: "茶山 灯",
    genre_tags: ["ファンタジー"],
    atmosphere_tags: ["ほのぼの", "コメディ"],
    sub_genre_tags: ["スローライフ", "料理"],
    volume_count: 8,
  }),
  card(7, { series_title: "竜と恋する薬師", author: "茶山 灯", genre_tags: ["ファンタジー", "恋愛"] }),
  card(8, { series_title: "恋と魔法の放浪記", author: "黒田 霧", genre_tags: ["恋愛"], volume_count: null }),
];

// おすすめの理由つき (ホームのあなたへのおすすめ)
export const RECOMMENDED: CardWithReason[] = CARDS.slice(0, 4).map((c, i) => ({
  ...c,
  reason: ["『星降る街の魔法使い』と同じ著者", "#魔法 #学園 がお気に入りに近い", "#恋愛 #王宮 がお気に入りに近い", "#ミステリー の傾向から"][i],
}));

export const SERIES: SeriesCard = CARDS[0];

export const VOLUMES: Volume[] = [1, 2, 3, 4, 5].map((n) => ({
  isbn: `97840000000${n}0`,
  title: `星降る街の魔法使い ${n}`,
  volume_number: n,
  volume_number_sub: null,
  published_date: `2026-0${n}-20`,
  cover_image_url: `/covers/${n}.svg`,
  hasSpecialEdition: n === 2,
}));

// さがすのタグの表。条件なしのときの件数
export const ALL_TAGS: FacetCount[] = [
  ...["ファンタジー", "恋愛", "SF", "ミステリー", "ホラー", "歴史"].map((tag, i) => ({ category: "genre", tag, n: 900 - i * 140 })),
  ...["ほのぼの", "シリアス", "コメディ", "切ない"].map((tag, i) => ({ category: "atmosphere", tag, n: 700 - i * 150 })),
  ...[
    "学園", "魔法", "異世界転生", "スローライフ", "成り上がり", "王宮", "騎士", "料理", "日常", "幼なじみ",
    "ダンジョン", "VRMMO", "悪役令嬢", "ハーレム", "バトル", "部活", "吸血鬼", "竜", "旅", "冒険者",
    "ギルド", "後宮", "政略結婚", "契約結婚", "やり直し", "追放", "聖女", "錬金術", "神様", "姉妹",
    "猫", "喫茶店",
  ].map((tag, i) => ({ category: "sub_genre", tag, n: 400 - i * 12 })),
];

// 「魔法」と入力したときの件数 (SF・ホラーなどは 0件)
export const COUNTS_FOR_MAGIC: FacetCount[] = [
  { category: "genre", tag: "ファンタジー", n: 120 },
  { category: "genre", tag: "恋愛", n: 45 },
  { category: "genre", tag: "ミステリー", n: 3 },
  { category: "atmosphere", tag: "ほのぼの", n: 60 },
  { category: "atmosphere", tag: "コメディ", n: 38 },
  { category: "atmosphere", tag: "シリアス", n: 21 },
  ...ALL_TAGS.filter((t) => t.category === "sub_genre").map((t, i) => ({ ...t, n: Math.max(0, 80 - i * 4) })),
];
