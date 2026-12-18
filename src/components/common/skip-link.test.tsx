// @vitest-environment jsdom
import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SkipLink } from "./skip-link";

// jsdom には scrollIntoView が無い
const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});

describe("SkipLink", () => {
  it("JavaScript が無くても飛べるよう、飛び先を指すページ内リンクにする", () => {
    render(<SkipLink targetId="results">検索結果へ移動</SkipLink>);

    expect(screen.getByRole("link", { name: "検索結果へ移動" }).getAttribute("href")).toBe("#results");
  });

  it("押すと、飛び先にフォーカスを移し、その先頭までスクロールする", () => {
    render(
      <>
        <SkipLink targetId="results">検索結果へ移動</SkipLink>
        <section id="results" tabIndex={-1} />
      </>,
    );

    fireEvent.click(screen.getByRole("link"));

    const target = document.getElementById("results");
    expect(document.activeElement).toBe(target);
    expect(scrollIntoView.mock.contexts).toEqual([target]);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
  });

  it("URL に # を付けない (ページ内リンクの動きを止める)", () => {
    render(
      <>
        <SkipLink targetId="results">検索結果へ移動</SkipLink>
        <section id="results" tabIndex={-1} />
      </>,
    );
    const link = screen.getByRole("link");
    const click = createEvent.click(link);

    fireEvent(link, click);

    expect(click.defaultPrevented).toBe(true);
    expect(window.location.hash).toBe("");
  });

  it("飛び先が画面に無いときは、何もしない", () => {
    render(<SkipLink targetId="missing">検索結果へ移動</SkipLink>);
    const link = screen.getByRole("link");
    link.focus();

    fireEvent.click(link);

    expect(document.activeElement).toBe(link);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
