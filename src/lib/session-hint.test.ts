import { describe, expect, it } from "vitest";

import { SESSION_COOKIE, SESSION_HINT_SCRIPT } from "./session-hint";

describe("SESSION_COOKIE", () => {
  it.each([
    ["sb-abcd-auth-token=base64-xxx", true],
    // 長いセッションは .0 .1 … に分かれる
    ["theme=dark; sb-abcd-auth-token.0=base64-xxx; sb-abcd-auth-token.1=yyy", true],
    // ログインの途中で置くものは、ログインしている印にしない
    ["sb-abcd-auth-token-code-verifier=zzz", false],
    ["theme=dark", false],
    ["", false],
  ])("%s → %s", (cookie, expected) => {
    expect(SESSION_COOKIE.test(cookie)).toBe(expected);
  });
});

describe("SESSION_HINT_SCRIPT", () => {
  function run(cookie: string) {
    const root = { attrs: new Map<string, string>(), setAttribute(k: string, v: string) { this.attrs.set(k, v); } };
    new Function("document", SESSION_HINT_SCRIPT)({ cookie, documentElement: root });
    return root.attrs.has("data-session");
  }

  it("ログインの Cookie があれば <html> に data-session を付ける", () => {
    expect(run("sb-abcd-auth-token=x")).toBe(true);
  });

  it("無ければ何もしない", () => {
    expect(run("theme=dark")).toBe(false);
  });
});
