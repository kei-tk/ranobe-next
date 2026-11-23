import type { ViewKey } from "@/features/search/params";

// 書影ありの版の、さがすの「表示」: 書影 (初期値) / リスト
export const VIEW_OPTIONS: { value: ViewKey; label: string }[] = [
  { value: "cover", label: "書影" },
  { value: "list", label: "リスト" },
];

export const DEFAULT_VIEW: ViewKey = "cover";
