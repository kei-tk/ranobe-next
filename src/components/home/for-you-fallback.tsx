"use client";

import { useSyncExternalStore } from "react";

import { SESSION_COOKIE } from "@/lib/session-hint";

// Cookie は変わっても知らせが来ないので、描くたびに読む (画面の切り替えのたびに作り直されるので、それで足りる)
const subscribe = () => () => {};

// 「あなたへのおすすめ」の、ログインの確認が終わるまでの表示。
// ログインの確認はサーバーで行うので待ち時間があるが、そのあいだに出すものを Cookie の有無で先に決める。
// - 前もって作った HTML (サーバーではログイン状態が分からない): 両方を出し、描画前のスクリプトが付けた <html data-session> で片方を隠す
// - ブラウザで描くとき (画面の切り替え・読み込みのあと): その時の Cookie を読んで片方だけを出す
export function ForYouFallback({ member, guest }: { member: React.ReactNode; guest: React.ReactNode }) {
  const hasSession = useSyncExternalStore(
    subscribe,
    () => SESSION_COOKIE.test(document.cookie),
    () => null,
  );

  if (hasSession === null) {
    return (
      <>
        <div className="session:hidden">{guest}</div>
        <div className="guest:hidden">{member}</div>
      </>
    );
  }
  return hasSession ? member : guest;
}
