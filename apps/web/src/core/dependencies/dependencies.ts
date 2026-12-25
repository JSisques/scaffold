import type { ILogger } from "@jsisques/ddd-kit/application";
import { createComposition } from "@jsisques/react-kit/composition";

/**
 * What the composition root gives to the hooks. Each context adds its own
 * entry in a file of its folder, because `core` cannot import a context.
 */
export interface IDependencies {
  readonly logger: ILogger;
}

export const [DependenciesProvider, useDependencies] =
  createComposition<IDependencies>("app");
