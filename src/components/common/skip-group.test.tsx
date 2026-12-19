// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { SkipGroup } from "./skip-group";

const PARENT = "タグ。Enter で中に入る";

function Page({ extra = false }: { extra?: boolean }) {
  return (
    <>
      <a href="/before">前</a>
      <SkipGroup label="タグ">
        <a href="/a">A</a>
        <a href="/b">B</a>
        <div role="region" aria-label="枠" tabIndex={0} />
        {extra ? <a href="/c">C</a> : null}
      </SkipGroup>
      <a href="/after">後</a>
    </>
  );
}

describe("SkipGroup", () => {
  it("Tab では枠に1回だけ止まり、中の部品を飛ばして次へ進む", async () => {
    const user = userEvent.setup();
    render(<Page />);

    await user.tab();
    await user.tab();
    expect(screen.getByRole("link", { name: PARENT })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole("link", { name: "後" })).toHaveFocus();
  });

  it("Shift+Tab で後ろから戻ると、中ではなく枠に止まる", async () => {
    const user = userEvent.setup();
    render(<Page />);
    screen.getByRole("link", { name: "後" }).focus();

    await user.tab({ shift: true });

    expect(screen.getByRole("link", { name: PARENT })).toHaveFocus();
  });

  it("Enter で中の最初の部品に入り、中では Tab で順に進める", async () => {
    const user = userEvent.setup();
    render(<Page />);
    screen.getByRole("link", { name: PARENT }).focus();

    await user.keyboard("{Enter}");
    expect(screen.getByRole("link", { name: "A" })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole("link", { name: "B" })).toHaveFocus();
    // もともと Tab で止まる枠 (tabIndex=0) は、中に入ったら元に戻る
    await user.tab();
    expect(screen.getByRole("region", { name: "枠" })).toHaveFocus();
  });

  it("中で Esc を押すと枠に戻り、また Tab で中を飛ばせる", async () => {
    const user = userEvent.setup();
    render(<Page />);
    screen.getByRole("link", { name: PARENT }).focus();
    await user.keyboard("{Enter}");

    await user.keyboard("{Escape}");
    expect(screen.getByRole("link", { name: PARENT })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole("link", { name: "後" })).toHaveFocus();
  });

  it("中から Tab で外へ出ると、また中を Tab の順番から外す", async () => {
    const user = userEvent.setup();
    render(<Page />);
    screen.getByRole("link", { name: PARENT }).focus();
    await user.keyboard("{Enter}");
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole("link", { name: "後" })).toHaveFocus();

    await user.tab({ shift: true });

    expect(screen.getByRole("link", { name: PARENT })).toHaveFocus();
  });

  it("後から増えた部品も、Tab で飛ばす", async () => {
    const user = userEvent.setup();
    function Growing() {
      const [extra, setExtra] = useState(false);
      return (
        <>
          <button onClick={() => setExtra(true)}>増やす</button>
          <Page extra={extra} />
        </>
      );
    }
    render(<Growing />);

    await user.click(screen.getByRole("button", { name: "増やす" }));
    screen.getByRole("link", { name: PARENT }).focus();

    await user.tab();

    expect(screen.getByRole("link", { name: "後" })).toHaveFocus();
  });

  it("Tab で飛ばしたあと、中の部品の tabindex は元のまま (もともと無いものは無いまま)", async () => {
    const user = userEvent.setup();
    render(<Page />);
    screen.getByRole("link", { name: PARENT }).focus();

    await user.tab();
    // 戻すのは、ブラウザがフォーカスを移した後 (次のタスク)
    await new Promise((resolve) => setTimeout(resolve));

    expect(screen.getByRole("link", { name: "A" }).hasAttribute("tabindex")).toBe(false);
    expect(screen.getByRole("region", { name: "枠" }).getAttribute("tabindex")).toBe("0");
  });

  it("マウスで中の部品を押したら中に入ったことにし、そこから Tab で次の部品に進める", async () => {
    const user = userEvent.setup();
    render(<Page />);

    await user.click(screen.getByRole("link", { name: "A" }));
    await user.tab();

    expect(screen.getByRole("link", { name: "B" })).toHaveFocus();
  });

  it("URL に # を付けない", async () => {
    const user = userEvent.setup();
    render(<Page />);
    screen.getByRole("link", { name: PARENT }).focus();

    await user.keyboard("{Enter}");

    expect(window.location.hash).toBe("");
  });
});
