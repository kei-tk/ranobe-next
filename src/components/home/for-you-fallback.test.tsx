// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import { ForYouFallback } from "./for-you-fallback";

const fallback = <ForYouFallback member={<p>おすすめの枠</p>} guest={<p>ログインの案内</p>} />;

afterEach(() => {
  document.cookie = "sb-abcd-auth-token=; max-age=0";
});

describe("ForYouFallback", () => {
  it("前もって作る HTML には両方を入れ、<html data-session> で片方を隠す印を付ける", () => {
    const html = renderToString(fallback);

    expect(html).toContain('<div class="session:hidden"><p>ログインの案内</p></div>');
    expect(html).toContain('<div class="guest:hidden"><p>おすすめの枠</p></div>');
  });

  it("ブラウザで描くときに、ログインの Cookie があればおすすめの枠だけを出す", () => {
    document.cookie = "sb-abcd-auth-token=base64-xxx";

    render(fallback);

    expect([screen.queryByText("おすすめの枠"), screen.queryByText("ログインの案内")].map(Boolean)).toEqual([true, false]);
  });

  it("ブラウザで描くときに、ログインの Cookie が無ければログインの案内だけを出す", () => {
    render(fallback);

    expect([screen.queryByText("おすすめの枠"), screen.queryByText("ログインの案内")].map(Boolean)).toEqual([false, true]);
  });
});
