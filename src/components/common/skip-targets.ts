// スキップリンクの飛び先。
// "use client" のファイルに置くと、サーバー部品 (page.tsx) からは文字列として読めないので、別のファイルにする

// さがす
export const SEARCH_CONTROLS_ID = "search-controls";
export const SEARCH_RESULTS_ID = "search-results";

// ホーム。先頭は、欄へ進むリンクが並ぶ場所 (戻ってすぐ、別の欄を選び直せるように)
export const HOME_TOP_ID = "home-top";
export const HOME_RELEASES_ID = "home-releases";
export const HOME_CALENDAR_ID = "home-calendar";

// 飛び先に共通の見た目。
// 余白 (176px) は、固定のヘッダーに隠れないため。ヘッダーは幅が狭いと折り返し、3段で 154px になる。
// 大きな箱の周りに枠が出ると、どこを選んでいるのか分かりにくいので、飛び先そのものにはフォーカスの枠を出さない
export const SKIP_TARGET_CLASS = "scroll-mt-44 outline-none";
