import { describe, expect, it, vi } from "vitest";

// lib/env.ts は読み込んだ時点で公開値を検証するので、環境変数を変えたら読み込み直す
async function loadEnv() {
  vi.resetModules();
  return import("./env");
}

describe("publicEnv", () => {
  it("URL と鍵がそろっていれば、その値を返す", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");

    const { publicEnv } = await loadEnv();

    expect(publicEnv).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    });
  });

  // 設定の漏れは、画面を開いてから壊れるのではなく、起動したときに気づけるようにする
  it.each([
    ["URL が URL の形でない", "NEXT_PUBLIC_SUPABASE_URL", "example.supabase.co"],
    ["URL がない", "NEXT_PUBLIC_SUPABASE_URL", undefined],
    ["鍵が空", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", ""],
    ["鍵がない", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", undefined],
  ])("%sときは、読み込んだ時点で失敗する", async (_, name, value) => {
    vi.stubEnv(name, value);

    const loading = loadEnv();

    await expect(loading).rejects.toThrow();
  });
});

describe("serverEnv", () => {
  // 境界値: 再検証のシークレットは16文字以上
  it("シークレットが16文字なら、その値を返す", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "s".repeat(16));
    const { serverEnv } = await loadEnv();

    const env = serverEnv();

    expect(env).toEqual({ REVALIDATE_SECRET: "s".repeat(16) });
  });

  it("シークレットが15文字なら失敗する", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "s".repeat(15));
    const { serverEnv } = await loadEnv();

    expect(() => serverEnv()).toThrow();
  });
});
