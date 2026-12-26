import { createHttpClient } from "@jsisques/react-kit/http";

/** The client of the REST API. Only `api/rest/` imports it. */
export const httpClient = createHttpClient({ baseUrl: "/api" });
