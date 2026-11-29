import { cleanup } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  if (typeof document !== "undefined") cleanup();
});

// next/image needs the Next runtime; a plain <img> is enough to check what is shown
vi.mock("next/image", () => ({
  default: ({ src, alt, fill, priority, ...rest }: Record<string, unknown>) => {
    void fill;
    void priority;
    return createElement("img", { src, alt, ...rest });
  },
}));
