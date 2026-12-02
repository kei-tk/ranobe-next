#!/usr/bin/env bash
# 本番の DB から、構造 (表・関数・トリガー・RLS など。データは含まない) だけを書き出し、
# ローカルの Supabase (結合テスト・E2E 用) の土台にする。本番の構造を変えたら、これで取り直す。
#
# 接続文字列は Supabase のダッシュボードの「Connect」→「Session pooler」の URI
# ([YOUR-PASSWORD] を DB のパスワードに置き換えたもの)。画面に出さず、シェルの履歴にも残さない
set -euo pipefail
cd "$(dirname "$0")/.."

out=supabase/migrations/20261126000000_baseline.sql
mkdir -p supabase/migrations

read -rsp "接続文字列を貼り付けて Enter: " DB_URL
echo

# 送る前に形を確かめる (パスワードは表示しない)。Session pooler のユーザー名は postgres.<プロジェクトID>
if ! printf '%s' "$DB_URL" | python3 -c '
import sys, urllib.parse as u
s = sys.stdin.read().strip()
problems = []
if not s.startswith(("postgresql://", "postgres://")):
    problems.append("postgresql:// で始まっていません")
if "[" in s or "]" in s:
    problems.append("[YOUR-PASSWORD] の角かっこが残っています。かっこごとパスワードに置き換えてください")
userinfo, at, rest = s.partition("://")[2].rpartition("@")
if not at:
    problems.append("@ がありません")
if ":" in userinfo:
    user, password = userinfo.split(":", 1)
else:
    user, password = userinfo, ""
for ch, enc in [("@", "%40"), ("#", "%23"), ("/", "%2F"), ("?", "%3F"), (":", "%3A")]:
    if ch in password:
        problems.append(f"パスワードに {ch} がそのまま入っています。{enc} に置き換えてください")
host_port, _, db = rest.partition("/")
db = db.split("?", 1)[0]
shown_user, shown_db = user or "なし", db or "なし"
if not user.startswith("postgres."):
    problems.append(f"ユーザー名が postgres.<プロジェクトID> の形ではありません (今: {shown_user})。Session pooler の文字列か確かめてください")
if db != "postgres":
    problems.append(f"DB 名が postgres ではありません (今: {shown_db})")
print(f"接続先: ユーザー {user} / ホスト {host_port} / DB {db} / パスワード {len(password)} 文字", file=sys.stderr)
for p in problems:
    print(f"  ✗ {p}", file=sys.stderr)
sys.exit(1 if problems else 0)
'; then
  unset DB_URL
  echo "接続文字列を直して、もう一度 ./scripts/dump-schema.sh を実行してください"
  exit 1
fi

npx supabase db dump --remote="$DB_URL" -f "$out"
unset DB_URL

echo "書き出しました: $out ($(wc -l < "$out") 行)"
