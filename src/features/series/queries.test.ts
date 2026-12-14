import { expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock("@/lib/supabase/public", () => ({ createPublicClient: () => ({ rpc }) }));
// お気に入りと読了は読めるが、おすすめの計算だけが失敗する DB
vi.mock("@/lib/supabase/server", () => {
  const rows = { select: () => rows, order: () => rows, limit: async () => ({ data: [{ series_id: "a" }], error: null }) };
  return { createClient: async () => ({ rpc, from: () => rows }) };
});

import { getRecommendationsForMe } from "./queries";

// ほかの動きは、本物の DB で確かめる (tests/integration/library.test.ts)。時間切れはそこでは起こせない
it("おすすめの計算が時間切れになっても、失敗させずに null を返し、原因をログに残す", async () => {
  const error = { code: "57014", message: "canceling statement due to statement timeout" };
  rpc.mockResolvedValue({ data: null, error });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});

  const recs = await getRecommendationsForMe();

  expect(recs).toBeNull();
  expect(log).toHaveBeenCalledWith(expect.any(String), error);
});
