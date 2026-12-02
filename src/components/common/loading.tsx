import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// 読み込み中の枠のまとまり (docs/ui-design.md §2.4)。画面の読み上げには「読み込み中」とだけ伝え、中の形は読ませない
export function Loading({
  label = "読み込み中",
  className,
  children,
}: {
  label?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-label={label} className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

// 1行分の文字の代わり。行の高さ (className の h-*) は本物と同じにして、帯だけ細くする (行どうしがくっついて見えないように)
export function SkeletonLine({ className, width = "w-full" }: { className: string; width?: string }) {
  return (
    <div aria-hidden className={cn("flex items-center", className)}>
      <Skeleton className={cn("h-[68%]", width)} />
    </div>
  );
}

// 同じ形が並ぶときに、帯の長さを少しずつ変える (毎回同じ並びになるよう、乱数ではなく番号で決める)
const WIDTHS = ["w-full", "w-4/5", "w-11/12", "w-3/4", "w-5/6", "w-2/3"];
export function lineWidth(i: number) {
  return WIDTHS[i % WIDTHS.length];
}
