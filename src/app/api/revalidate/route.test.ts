import { beforeEach, describe, expect, it, vi } from "vitest";

const { revalidateTag } = vi.hoisted(() => ({ revalidateTag: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag }));

import { POST } from "./route";

const SECRET = "s".repeat(32);

function request(body: string, headers: Record<string, string> = { "x-revalidate-secret": SECRET }) {
  return new Request("http://localhost/api/revalidate", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}
const json = (tags: unknown) => JSON.stringify({ tags });
const tagsOf = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`);

beforeEach(() => {
  vi.stubEnv("REVALIDATE_SECRET", SECRET);
});

describe("POST /api/revalidate", () => {
  it.each([
    ["ない", {}],
    ["間違っている (同じ長さ)", { "x-revalidate-secret": "x".repeat(32) }],
    ["長さが違う", { "x-revalidate-secret": "short" }],
  ])("シークレットが%sときは 401", async (_, headers) => {
    const res = await POST(request(json(["series"]), headers));

    expect(res.status).toBe(401);
  });

  it("シークレットが違うときは、理由を JSON で返す", async () => {
    const res = await POST(request(json(["series"]), { "x-revalidate-secret": "x".repeat(32) }));

    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it("シークレットが違うときは、キャッシュを捨てない", async () => {
    await POST(request(json(["series"]), { "x-revalidate-secret": "x".repeat(32) }));

    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it.each([
    ["JSON でない", "tags=series"],
    ["tags がない", "{}"],
    ["tags が空", json([])],
    ["tags が51個", json(tagsOf(51))],
    ["tag が257文字", json(["a".repeat(257)])],
    ["tag が空文字", json([""])],
  ])("本文が正しくない (%s) ときは 400", async (_, body) => {
    const res = await POST(request(body));

    expect(res.status).toBe(400);
  });

  it("本文が正しくないときは、理由を JSON で返す", async () => {
    const res = await POST(request("{}"));

    expect(await res.json()).toEqual({ error: "tags を1つ以上指定してください" });
  });

  // 境界値: 50個・256文字までは受け付ける
  it.each([
    ["tags が50個", tagsOf(50)],
    ["tag が256文字", ["a".repeat(256)]],
  ])("上限ちょうど (%s) なら 200", async (_, tags) => {
    const res = await POST(request(json(tags)));

    expect(res.status).toBe(200);
  });

  it("正しければ、どのタグを古い扱いにしたかを返す", async () => {
    const res = await POST(request(json(["series", "series:abc"])));

    expect(await res.json()).toEqual({ revalidated: ["series", "series:abc"] });
  });

  it("指定したタグごとに、裏で作り直す設定 (max) で古い扱いにする", async () => {
    await POST(request(json(["series", "series:abc"])));

    expect(revalidateTag.mock.calls).toEqual([
      ["series", "max"],
      ["series:abc", "max"],
    ]);
  });
});
