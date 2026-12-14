import { execFileSync } from "node:child_process";

// supabase/config.toml の project_id から付く、ローカルの DB のコンテナの名前
const DB_CONTAINER = "supabase_db_ranobeNext";

// データを足した状態で SELECT を流し、足したデータは必ず取り消す (ほかのテストからは見えない)。
// 架空の作品データでは起こせない状態を確かめるときに使う。supabase-js ではトランザクションを使えないので、psql で流す
export function selectWith(setup: string, select: string): string[] {
  const out = execFileSync(
    "docker",
    ["exec", "-i", DB_CONTAINER, "psql", "-U", "postgres", "-q", "-At", "-v", "ON_ERROR_STOP=1"],
    { input: `BEGIN;\n${setup};\n${select};\nROLLBACK;\n`, encoding: "utf8" },
  );
  return out.split("\n").filter(Boolean);
}
