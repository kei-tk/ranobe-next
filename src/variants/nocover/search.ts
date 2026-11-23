import type { ViewKey } from "@/features/search/params";

// 書影なしの版の、さがすの「表示」: カード / 表 / あらすじ (初期値)
export const VIEW_OPTIONS: { value: ViewKey; label: string }[] = [
  { value: "card", label: "カード" },
  { value: "table", label: "表" },
  { value: "syn", label: "あらすじ" },
];

export const DEFAULT_VIEW: ViewKey = "syn";
