import { describe, expect, it, vi } from "vitest";

import { formatDotDate, formatLongDate, formatShortDate, formatVolumes } from "./format";

describe("formatShortDate", () => {
  it.each([
    ["2026-10-10", "10/10(土)"],
    ["2026-01-05", "1/5(月)"],
    ["2024-02-29", "2/29(木)"], // うるう日
    ["2026-12-31", "12/31(木)"], // 年末
  ])("%s → %s", (date, expected) => {
    const text = formatShortDate(date);

    expect(text).toBe(expected);
  });

  it("時刻付きの文字列でも日付の部分だけを使う", () => {
    const text = formatShortDate("2026-10-10T23:30:00-10:00");

    expect(text).toBe("10/10(土)");
  });

  // 日付を Date に変換してローカル時刻で読むと、日本より西のタイムゾーンでは前の日になる。それが起きないこと
  it.each(["Asia/Tokyo", "America/Los_Angeles", "Pacific/Kiritimati", "UTC"])(
    "タイムゾーンが %s でも日付と曜日がずれない",
    (tz) => {
      vi.stubEnv("TZ", tz);

      const text = formatShortDate("2026-10-10");

      expect(text).toBe("10/10(土)");
    },
  );

  it.each([null, undefined, "", "不明", "2026/10/10", "予定2026-10-10"])("日付として読めない値 %o は「発売日不明」", (date) => {
    const text = formatShortDate(date);

    expect(text).toBe("発売日不明");
  });
});

describe("formatDotDate", () => {
  it.each([
    ["2026-01-05", "1.05"],
    ["2026-11-20", "11.20"],
    [null, "—"],
  ])("%o → %s (日は2桁)", (date, expected) => {
    const text = formatDotDate(date);

    expect(text).toBe(expected);
  });
});

describe("formatLongDate", () => {
  it.each([
    ["2026-01-05", "2026/1/5"],
    ["2026-12-31", "2026/12/31"],
    [undefined, "—"],
  ])("%o → %s (0埋めなし)", (date, expected) => {
    const text = formatLongDate(date);

    expect(text).toBe(expected);
  });
});

describe("formatVolumes", () => {
  it.each([
    [1, "全1巻"],
    [12, "全12巻"],
    [0, "巻数不明"],
    [null, "巻数不明"],
    [undefined, "巻数不明"],
  ])("%o → %s", (count, expected) => {
    const text = formatVolumes(count);

    expect(text).toBe(expected);
  });
});
