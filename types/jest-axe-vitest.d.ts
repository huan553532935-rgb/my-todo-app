// Bridge @types/jest-axe (which extends jest.Matchers) into vitest's Assertion.
// Without this, tsc complains about toHaveNoViolations not existing on
// vitest's Assertion<T> even though the matcher is registered at runtime.
import type { AxeResults } from "axe-core";

declare module "@vitest/expect" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface Assertion<R = unknown> {
    toHaveNoViolations(): Promise<void>;
  }
  interface AsymmetricMatchersContaining {
    toHaveNoViolations(): void;
  }
}

// Silence the implicit-any error for the jest-axe module itself when
// @types/jest-axe is already installed (TS < 5.5 can be confused by the
// triple-slash reference to "jest" in @types/jest-axe/index.d.ts).
export type { AxeResults };
