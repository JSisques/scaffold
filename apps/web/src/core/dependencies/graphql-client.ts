import { createHttpClient } from "@jsisques/react-kit/http";
import { authorizationHeaders, session } from "@/core/session/session";

/**
 * The client of the GraphQL API, at `/api/graphql`. Only `api/graphql/` imports
 * it.
 */
export const graphqlClient = createHttpClient({
  baseUrl: "/api",
  headers: authorizationHeaders,
  onUnauthorized: session.refresh,
});
