import { execFileSync } from "node:child_process";

// 動いているローカルの Supabase (npm run db:start) の URL と鍵を読む。結合テストと E2E の設定で使う。
// 鍵はローカル専用の固定値で、本番の鍵ではない
export function localSupabase(): Record<string, string> {
  try {
    const out = execFileSync("npx", ["supabase", "status", "-o", "json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return JSON.parse(out);
  } catch {
    throw new Error("ローカルの Supabase が動いていません。先に npm run db:start を実行してください");
  }
}
