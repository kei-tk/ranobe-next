// Storybook 用の偽物 (.storybook/preview.tsx の sb.mock で差し替わる)。既定は「保存に成功する」
import { fn } from "storybook/test";

import type * as actual from "../library";

export type { LibraryStatus } from "../library";

export const getLibraryStatus = fn<typeof actual.getLibraryStatus>(async () => ({
  loggedIn: false,
  favorite: false,
  read: false,
})).mockName("getLibraryStatus");
export const setFavorite = fn<typeof actual.setFavorite>(async (_id, on) => on).mockName("setFavorite");
export const setRead = fn<typeof actual.setRead>(async (_id, on) => on).mockName("setRead");
