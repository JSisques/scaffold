import {
  createProblemDetailsClient,
  httpLinkOptions,
} from "@jsisques/react-kit/trpc";
import type { AppRouter } from "@repo/api";
import { httpBatchLink } from "@trpc/client";

/** The client of the tRPC API. Only `api/trpc/` imports it. */
export const trpcClient = createProblemDetailsClient<AppRouter>({
  links: [
    // The api refuses a batch of more than 10 calls (`maxBatchSize`).
    httpBatchLink(httpLinkOptions({ url: "/api/trpc", maxItems: 10 })),
  ],
});
