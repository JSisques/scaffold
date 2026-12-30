import { createHttpClient } from "@jsisques/react-kit/http";
import { createQueryClient } from "@jsisques/react-kit/query";
import { createAppSession } from "./app-session";

/** The one of the app: the session empties it when it closes. */
export const queryClient = createQueryClient();

export const session = createAppSession({
  queryClient,
  http: createHttpClient({ baseUrl: "/api" }),
  browser: window,
});

/** What the clients of the api send with each request. */
export function authorizationHeaders(): Record<string, string> {
  const { accessToken } = session.store.getState();
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}
