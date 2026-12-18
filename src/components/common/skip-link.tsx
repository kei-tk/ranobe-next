"use client";

import type { MouseEvent, ReactNode } from "react";

// キーボードで操作する人が、長い並び (さがすのタグなど) を飛ばすためのリンク。ふだんは見えず、フォーカスが来たときだけ出す。
// 置いた場所の左上に重ねて出すので (下の行をずらさないため)、親に relative を付けて使う。
// 飛び先 (targetId) の要素には id と tabIndex={-1} を付ける (リンクやボタンでない要素は、そうしないとフォーカスを受け取れない)
export function SkipLink({ targetId, children }: { targetId: string; children: ReactNode }) {
  // ページ内リンクの動きに任せると、URL に #... が付き、履歴も1つ増える。検索の URL を条件だけに保つため、自分で移す
  function handleSkip(e: MouseEvent) {
    const target = document.getElementById(targetId);
    if (!target) return;
    e.preventDefault();
    // focus のスクロールは位置を選べず、固定のヘッダーに隠れることがあるので、scrollIntoView に任せる
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  }

  return (
    <a
      href={`#${targetId}`}
      onClick={handleSkip}
      className="sr-only focus:not-sr-only focus:absolute focus:top-0 focus:left-0 focus:z-10 focus:border-2 focus:border-foreground focus:bg-background focus:px-3 focus:py-2 focus:text-[13px] focus:font-bold focus:whitespace-nowrap focus:text-foreground"
    >
      {children}
    </a>
  );
}
