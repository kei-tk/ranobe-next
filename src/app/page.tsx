import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { SectionHeading } from "@/components/common/section-heading";
import { ForYouFallback } from "@/components/home/for-you-fallback";
import { ReleaseCalendar, ReleaseCalendarSkeleton } from "@/components/home/release-calendar";
import { Button } from "@/components/ui/button";
import { getRecentReleases, getRecommendationsForMe } from "@/features/series/queries";
import { pickRandom } from "@/lib/random";
import { getCurrentUser } from "@/lib/supabase/server";
import { variant } from "@/variants";

// 版 (書影あり / なし) で変わる部品は variants/ にある
const { RELEASE_COUNT, SeriesCollection, SeriesCollectionSkeleton } = variant;

// あなたへのおすすめの件数と、計算を待つあいだの枠
const RECOMMEND_COUNT = 8;
const recommendationsSkeleton = <SeriesCollectionSkeleton kind="recommend" count={RECOMMEND_COUNT} />;

// ホーム (docs/ui-design.md §3.1)
export default function HomePage() {
  return (
    <div className="flex flex-col gap-14">
      {/* ログインの確認を待つあいだも、Cookie の有無で「おすすめの枠」か「ログインの案内」を先に出す */}
      <Suspense fallback={<ForYouFallback member={<ForYouFrame>{recommendationsSkeleton}</ForYouFrame>} guest={<GuestPrompt />} />}>
        <ForYou />
      </Suspense>

      <section className="flex flex-col gap-5">
        <SectionHeading title="新作・新刊" note="最近発売された作品からランダムに表示" />
        <Suspense fallback={<SeriesCollectionSkeleton kind="release" count={RELEASE_COUNT} />}>
          <RecentReleases />
        </Suspense>
      </section>

      <Suspense fallback={<ReleaseCalendarSkeleton />}>
        <Calendar />
      </Suspense>
    </div>
  );
}

// 候補 (キャッシュ済み) から、表示のたびにランダムに12件を選ぶ
async function RecentReleases() {
  const candidates = await getRecentReleases();
  // ランダムな値はリクエストごとに変わるので、ここから先はリクエストのたびに描くと Next.js に伝える
  await connection();
  return <SeriesCollection cards={pickRandom(candidates, RELEASE_COUNT)} kind="release" />;
}

async function Calendar() {
  return <ReleaseCalendar cards={await getRecentReleases()} />;
}

// 「あなたへのおすすめ」はログイン状態で中身が変わるので、Suspense で分けてリクエストごとに描く。
// 見出しの枠は最初から出し (ForYouFallback)、作品の並びだけを後から差し込む
async function ForYou() {
  const user = await getCurrentUser();
  if (!user) return <GuestPrompt />;
  return (
    <ForYouFrame>
      <Suspense fallback={recommendationsSkeleton}>
        <Recommendations />
      </Suspense>
    </ForYouFrame>
  );
}

function ForYouFrame({ children }: { children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-5">
      <SectionHeading title="あなたへのおすすめ" note="お気に入り・読了した作品から選んでいます" />
      {children}
    </section>
  );
}

function GuestPrompt() {
  return (
    <div className="flex flex-wrap items-center gap-5 bg-muted px-5 py-4">
      <div className="flex flex-[1_1_320px] flex-col gap-0.5">
        <span className="text-base font-extrabold">あなたへのおすすめ</span>
        <span className="text-[13px] text-muted-foreground">
          ログインすると、お気に入り・読了した作品をもとにおすすめが表示されます。
        </span>
      </div>
      <Button asChild>
        <Link href="/auth">ログイン</Link>
      </Button>
    </div>
  );
}

async function Recommendations() {
  const recs = await getRecommendationsForMe(RECOMMEND_COUNT);
  if (recs === null) {
    return (
      <p className="text-sm text-muted-foreground">
        おすすめを読み込めませんでした。少し待ってから再読み込みしてください。
      </p>
    );
  }
  if (!recs.length) {
    return (
      <p className="text-sm text-muted-foreground">
        作品の詳細ページで「お気に入りに追加」「読み終わった」を押すと、ここにおすすめが表示されます。
      </p>
    );
  }
  return <SeriesCollection cards={recs} kind="recommend" />;
}
