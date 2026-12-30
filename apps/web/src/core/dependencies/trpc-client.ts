import {
  createProblemDetailsClient,
  httpLinkOptions,
} from "@jsisques/react-kit/trpc";
import type { AppRouter } from "@repo/api";
import { httpBatchLink } from "@trpc/client";
import { authorizationHeaders, session } from "@/core/session/session";

/** The client of the tRPC API. Only `api/trpc/` imports it. */
export const trpcClient = createProblemDetailsClient<AppRouter>({
  links: [
    // The api refuses a batch of more than 10 calls (`maxBatchSize`).
    httpBatchLink(
      httpLinkOptions({
        url: "/api/trpc",
        maxItems: 10,
        headers: authorizationHeaders,
      }),
    ),
  ],
  onUnauthorized: session.refresh,
});
