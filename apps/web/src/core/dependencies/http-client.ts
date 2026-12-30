import { createHttpClient } from "@jsisques/react-kit/http";
import { authorizationHeaders, session } from "@/core/session/session";

/** The client of the REST API. Only `api/rest/` imports it. */
export const httpClient = createHttpClient({
  baseUrl: "/api",
  headers: authorizationHeaders,
  onUnauthorized: session.refresh,
});
