#!/usr/bin/env bash
# 見た目の比較 (npm run test:visual) を、CI と同じ Linux の Chromium (Playwright の Docker イメージ) で流す。
# 基準の画像は Linux で撮ったものだけを git に入れる。macOS とは文字の描き方が違うので、Mac で撮った画像とは必ずずれる
#
#   npm run test:visual:docker               基準と比べる。基準の無いストーリーは、いまの見た目を基準として撮り、
#                                            確かめてもらうために失敗と出す (画像を見てから、もう一度流すと通る)
#   npm run test:visual:docker -- --update   基準を撮り直す (見た目を意図して変えたとき)
#
# 差分が出たときは .vitest/attachments/ に、基準・いまの見た目・差分の画像が残る
set -euo pipefail

cd "$(dirname "$0")/.."

# イメージの版は、入っている Playwright と同じにする (違うと Chromium の版が変わり、見た目もずれる)
version=$(node -p "require('@playwright/test/package.json').version")
image="mcr.microsoft.com/playwright:v${version}-noble"

# CI のランナーは x86_64 なので、Apple Silicon の Mac でも x86_64 で動かす (CPU の種類で描き方が少し変わるため)。
# node_modules は Linux 用のものが要るので、Mac の node_modules とは別の Docker のボリュームに置く
docker run --rm --init \
  --platform linux/amd64 \
  -v "$PWD":/work \
  -v ranobe-next-node-modules:/work/node_modules \
  -w /work \
  -e NEXT_TELEMETRY_DISABLED=1 \
  "$image" \
  bash -c '
    set -euo pipefail
    # package-lock.json が変わったときだけ入れ直す (毎回入れると数分かかる)
    hash=$(sha256sum package-lock.json | cut -d" " -f1)
    if [ "$(cat node_modules/.lock-hash 2>/dev/null)" != "$hash" ]; then
      npm ci --no-audit --no-fund
      echo "$hash" > node_modules/.lock-hash
    fi
    VISUAL=1 npx vitest run --project="storybook*" "$@"
  ' -- "$@"
