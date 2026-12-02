import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CARDS, RECOMMENDED, VOLUMES } from "@/test/story-data";

import * as cover from "./cover/collection";
import { DetailSkeleton as CoverDetailSkeleton } from "./cover/detail";
import * as coverVolumes from "./cover/volume-table";
import * as nocover from "./nocover/collection";
import { DetailSkeleton as NocoverDetailSkeleton } from "./nocover/detail";
import * as nocoverVolumes from "./nocover/volume-table";

// 書影あり (cover) / なし (nocover) の版で形が変わる部品。本番ではビルドごとに片方だけを使うが、ここでは両方を並べて見られる
const meta = {
  title: "版ごとの部品",
  decorators: [(Story) => <div className="w-[1000px]">{Story()}</div>],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const CoverCollection: Story = {
  name: "書影あり: おすすめの並び",
  render: () => <cover.SeriesCollection cards={RECOMMENDED} kind="recommend" />,
};

export const NocoverCollection: Story = {
  name: "書影なし: おすすめの並び",
  render: () => <nocover.SeriesCollection cards={RECOMMENDED} kind="recommend" />,
};

export const CollectionSkeletons: Story = {
  name: "読み込み中: おすすめの並び (書影あり / なし)",
  render: () => (
    <div className="flex flex-col gap-10">
      <cover.SeriesCollectionSkeleton kind="recommend" count={4} />
      <nocover.SeriesCollectionSkeleton kind="recommend" count={4} />
    </div>
  ),
};

export const CoverVolumes: Story = {
  name: "書影あり: 巻一覧",
  render: () => <coverVolumes.VolumeTable volumes={VOLUMES} />,
};

export const NocoverVolumes: Story = {
  name: "書影なし: 巻一覧",
  render: () => <nocoverVolumes.VolumeTable volumes={VOLUMES} />,
};

export const VolumesWithSkeleton: Story = {
  name: "読み込み中と本物: 巻一覧 (書影あり / なし)",
  render: () => (
    <div className="grid grid-cols-2 gap-8">
      <coverVolumes.VolumeTableSkeleton rows={3} />
      <coverVolumes.VolumeTable volumes={VOLUMES.slice(0, 3)} />
      <nocoverVolumes.VolumeTableSkeleton rows={3} />
      <nocoverVolumes.VolumeTable volumes={VOLUMES.slice(0, 3)} />
    </div>
  ),
};

export const DetailSkeletons: Story = {
  name: "読み込み中: 作品詳細 (書影あり / なし)",
  render: () => (
    <div className="flex flex-col gap-16">
      <CoverDetailSkeleton />
      <NocoverDetailSkeleton />
    </div>
  ),
};

// 一覧で使う作品データの確認用 (並べ方が変わっても同じデータで比べられるように)
export const ReleaseRow: Story = {
  name: "書影あり: 新作の並び",
  render: () => <cover.SeriesCollection cards={CARDS} kind="release" />,
};
