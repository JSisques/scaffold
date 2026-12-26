import type { ILogger } from "@jsisques/ddd-kit/application";
import { createComposition } from "@jsisques/react-kit/composition";
import type { IHttpClient } from "@jsisques/react-kit/http";

/** What `main.tsx` gives to the hooks and the layouts. */
export interface IDependencies {
  readonly logger: ILogger;
  readonly http: IHttpClient;
}

export const [DependenciesProvider, useDependencies] =
  createComposition<IDependencies>("app");
