"use client";

import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";

// キーボードで操作する人が、長い並び (さがすのタグ・作品の一覧など) を Tab 1回で飛ばせるようにする枠。
// 枠全体に広げたリンク (Stretched Link) を1つだけ Tab で止まる場所にし、中の部品には外から Tab で入れないようにする。
//   Tab   → 枠を飛ばして、次の部品へ (後ろから Shift+Tab で戻ったときも、中ではなく枠に止まる)
//   Enter → 中の最初の部品へ入る。中では Tab で順に進む
//   Esc   → 中から枠へ戻る
// リンクは枠の上に重なるが、マウスの操作は通す (pointer-events: none)。マウスで中の部品を押したときは、中に入ったことにする
export function SkipGroup({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const contentId = useId();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // 中にいるか。キーボードで入ったときだけ、戻り方 (Esc) を表示する。
  // 判定はイベントの最中に使うので ref で持ち、表示のためだけに state にも写す
  const insideRef = useRef<Inside>("no");
  const [inside, setInsideState] = useState<Inside>("no");
  const setInside = (next: Inside) => {
    insideRef.current = next;
    setInsideState(next);
  };

  // 外にいる間は、Tab を押した瞬間だけ中の部品を Tab の順番から外し、ブラウザがフォーカスを移したら戻す。
  // ずっと外したままにすると、後から届く一覧 (読み込みの差し替え) に描画前から手を入れることになり、React の描画と食い違う。
  // また、画面の読み上げソフトが中を読み進めるときの邪魔もしない
  useEffect(() => {
    function onKeyDown(e: globalThis.KeyboardEvent) {
      const content = contentRef.current;
      if (e.key !== "Tab" || !content || insideRef.current !== "no") return;
      lock(content);
      setTimeout(() => unlock(content));
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, []);

  function enter(e: MouseEvent) {
    e.preventDefault();
    const content = contentRef.current;
    if (!content) return;
    setInside("key");
    firstTabbable(content)?.focus();
  }

  function leave(e: KeyboardEvent) {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    e.preventDefault();
    setInside("no");
    linkRef.current?.focus();
  }

  return (
    <div
      className={cn("relative", className)}
      // 枠の外へフォーカスが出たら、また中を Tab の順番から外す
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setInside("no");
      }}
    >
      <a
        ref={linkRef}
        href={`#${contentId}`}
        onClick={enter}
        onFocus={revealTop}
        // 枠と同じ大きさにして、フォーカスの枠を一覧の周りに出す (固定のヘッダーに隠れないための余白は、html の scroll-padding で取る)
        className="peer pointer-events-none absolute inset-0 z-10 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand focus-visible:outline-solid"
      >
        <span className="sr-only">{`${label}。Enter で中に入る`}</span>
      </a>
      {/* 枠の中の部品を隠さないよう、枠のすぐ上に出す */}
      <Hint className="hidden peer-focus-visible:block">
        {label}: <kbd>Enter</kbd> で中に入る
      </Hint>
      {inside === "key" ? (
        <Hint>
          {label}: <kbd>Esc</kbd> で外に出る
        </Hint>
      ) : null}
      <div
        id={contentId}
        ref={contentRef}
        onKeyDown={leave}
        // Enter で入ったとき (key) は、そのまま残す (フォーカスを移した直後に、この処理も呼ばれる)
        onFocus={() => {
          if (insideRef.current === "no") setInside("pointer");
        }}
      >
        {children}
      </div>
    </div>
  );
}

// 画面より高い枠 (新刊カレンダーなど) に Tab で来ると、ブラウザは枠の下端に合わせてスクロールし、上端が固定のヘッダーの裏に隠れる。
// 上端が隠れていたら、上端に合わせ直す (html の scroll-padding の分だけ下げて止まる)
function revealTop(e: FocusEvent<HTMLElement>) {
  const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  if (e.currentTarget.getBoundingClientRect().top < padding) e.currentTarget.scrollIntoView?.({ block: "start" });
}

type Inside = "no" | "key" | "pointer";

function Hint({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute bottom-full left-0 z-10 mb-1 border-2 border-foreground bg-background px-2 py-1 text-xs font-bold whitespace-nowrap text-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

// Tab で止まりうる部品。Radix のスクロールの枠は、Chrome と Firefox が「中に止まる部品が無いと枠そのものに止まる」ので含める
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex], [data-slot="scroll-area-viewport"]';
// 外す前の tabindex を覚えておく属性 (もともと無いときは空文字)
const SAVED = "data-skip-group-tabindex";

function lock(content: HTMLElement) {
  for (const el of content.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (el.hasAttribute(SAVED)) continue;
    el.setAttribute(SAVED, el.getAttribute("tabindex") ?? "");
    el.tabIndex = -1;
  }
}

function unlock(content: HTMLElement) {
  for (const el of content.querySelectorAll<HTMLElement>(`[${SAVED}]`)) {
    const saved = el.getAttribute(SAVED);
    if (saved) el.setAttribute("tabindex", saved);
    else el.removeAttribute("tabindex");
    el.removeAttribute(SAVED);
  }
}

function firstTabbable(content: HTMLElement) {
  return [...content.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
    (el) => el.tabIndex >= 0 && el.getAttribute("data-slot") !== "scroll-area-viewport",
  );
}
