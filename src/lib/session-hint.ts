// ブラウザが Supabase のログインの Cookie (sb-<プロジェクト>-auth-token。長いと .0 .1 … に分かれる) を持っているか。
// 中身は確かめないので、表示の出し分けの目安にだけ使う (認可は Server Component の getClaims() と RLS で行う)。
// ログインの途中で一時的に置く sb-…-auth-token-code-verifier は含めない
export const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=/;

// 前もって作った HTML はログイン状態を知らないので、描画の前にこのスクリプトで <html data-session> を付け、
// CSS (globals.css の session: / guest:) でログイン中かどうかの見た目を出し分ける
export const SESSION_HINT_SCRIPT = `${SESSION_COOKIE}.test(document.cookie)&&document.documentElement.setAttribute("data-session","")`;
