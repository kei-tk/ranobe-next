// toBeDisabled / toHaveValue など、画面の要素を確かめる判定を expect に足す
import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Testing Library の自動の後片付けは Vitest の globals を前提にしているので、ここで明示する
afterEach(() => {
  cleanup();
});
