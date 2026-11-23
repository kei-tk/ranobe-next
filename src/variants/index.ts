import { SHOW_COVERS } from "@/lib/variant";

import * as cover from "./cover";
import * as nocover from "./nocover";
import type { Variant } from "./types";

// ビルドしている版の部品。ページはここから取り出して使う (docs/ui-design.md §8)
export const variant: Variant = SHOW_COVERS ? cover : nocover;

export type { CollectionKind } from "./types";
