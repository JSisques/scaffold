import type { ILogger } from "@jsisques/ddd-kit/application";
import { createComposition } from "@jsisques/react-kit/composition";
import type { IHttpClient } from "@jsisques/react-kit/http";
import type { trpcClient } from "@/core/dependencies/trpc-client";
import type { IAppSession } from "@/core/session/app-session";

/** What the hooks and the layouts get from `useDependencies`. */
export interface IDependencies {
  readonly logger: ILogger;
  readonly session: IAppSession;
  // Only the specs and the stories give a client, to replace the real one.
  // Each module of `api/` has its own.
  readonly http?: IHttpClient; // setup:if web-rest
  readonly trpc?: typeof trpcClient; // setup:if web-trpc
  readonly graphql?: Pick<IHttpClient, "graphql">; // setup:if web-graphql
}

export const [DependenciesProvider, useDependencies] =
  createComposition<IDependencies>("app");
