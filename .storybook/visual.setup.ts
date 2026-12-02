// 見た目の比較 (npm run test:visual のときだけ)。ストーリーの描画と play が終わったら、描いた部分を撮って基準の画像と比べる。
// 違っていたら、実際の画像と差分の画像が .vitest-attachments/ に残る
import { afterEach, expect, inject } from "vitest";
import { page } from "vitest/browser";

declare module "vitest" {
  interface ProvidedContext {
    visual: boolean;
  }
}

afterEach(async ({ task }) => {
  const storyId = (task.meta as { storyId?: string }).storyId;
  // 描画や操作のテストで落ちたものは撮らない (失敗の理由が見えにくくなるため)
  if (!inject("visual") || !storyId || task.result?.state === "fail") return;

  const root = document.querySelector<HTMLElement>("[data-story-root]");
  if (!root) throw new Error(`[見た目の比較] ${storyId} の描画先が見つかりません`);

  // 画面の外にある書影も読み込ませ、文字と画像がそろってから撮る
  const images = [...root.querySelectorAll("img")];
  for (const img of images) img.loading = "eager";
  await Promise.all(images.map((img) => img.decode().catch(() => undefined)));
  await document.fonts.ready;

  // 画像の名前: <ファイル名>--<ストーリー名>--<テーマ> (ストーリーの ID はタイトルが日本語なので、ファイル名で区別する)
  const file = task.file.name.split("/").pop()!.replace(/\.stories\.tsx?$/, "");
  const story = storyId.split("--").pop();
  const theme = document.documentElement.classList.contains("dark") ? "dark" : "light";
  await expect.element(page.elementLocator(root)).toMatchScreenshot(`${file}--${story}--${theme}`);
});
