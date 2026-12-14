// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "./theme-provider";
import { ThemeToggle } from "./theme-toggle";

// 端末の設定 (ライト / ダーク)。jsdom には matchMedia が無いので、代わりを置く
function setDevice(theme: "light" | "dark") {
  vi.stubGlobal("matchMedia", () => ({ matches: theme === "dark", addListener: () => {}, removeListener: () => {} }));
}

function openPage() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

async function choose(label: string) {
  await userEvent.click(screen.getByRole("button", { name: "表示テーマを切り替える" }));
  await userEvent.click(await screen.findByRole("menuitemradio", { name: label }));
}

const expectDark = (dark: boolean) =>
  waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(dark));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
});

describe("ThemeToggle", () => {
  it.each([
    ["light", false],
    ["dark", true],
  ] as const)("まだ選んでいなければ、端末の設定 (%s) に合わせる", async (device, dark) => {
    setDevice(device);

    openPage();

    await expectDark(dark);
  });

  it.each([
    ["ライト", "dark", false],
    ["ダーク", "light", true],
  ] as const)("「%s」を選ぶと、端末の設定 (%s) によらずその色になる", async (label, device, dark) => {
    setDevice(device);
    openPage();

    await choose(label);

    await expectDark(dark);
  });

  it("「端末の設定に合わせる」を選ぶと、端末の設定に戻る", async () => {
    setDevice("light");
    openPage();
    await choose("ダーク");

    await choose("端末の設定に合わせる");

    await expectDark(false);
  });

  it("選んだテーマを覚えていて、開き直しても同じ色にする", async () => {
    setDevice("light");
    const page = openPage();
    await choose("ダーク");
    page.unmount();
    document.documentElement.className = "";

    openPage();

    await expectDark(true);
  });
});
