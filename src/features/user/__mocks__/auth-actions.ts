// Storybook 用の偽物 (.storybook/preview.tsx の sb.mock で差し替わる)。本物はサーバーで Supabase に問い合わせるので、ブラウザだけでは動かない。
// 既定は「何も起きない (エラーも案内も無い)」。ストーリーで mocked(signIn).mockResolvedValue(...) のように変える
import { fn } from "storybook/test";

import type * as actual from "../auth-actions";

export type { AuthFormState } from "../auth-actions";

export const signIn = fn<typeof actual.signIn>(async () => ({})).mockName("signIn");
export const signUp = fn<typeof actual.signUp>(async () => ({})).mockName("signUp");
export const signOut = fn<typeof actual.signOut>(async () => {}).mockName("signOut");
