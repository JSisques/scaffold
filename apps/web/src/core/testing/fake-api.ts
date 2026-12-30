/**
 * A `fetch` for the specs of the clients. Each refresh gives a new token, and the
 * api rejects the first one with a 401, as an expired token.
 */
export function fakeApi(answer: unknown) {
  const requests: [url: string, authorization: string | null][] = [];
  let tokens = 0;

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });

  const fetch = async (url: string, init: RequestInit) => {
    const authorization = new Headers(init.headers).get("authorization");
    requests.push([url, authorization]);
    if (url === "/api/v1/auth/refresh") {
      return json({ accessToken: `token-${++tokens}` });
    }
    return authorization === "Bearer token-1" ? json({}, 401) : json(answer);
  };

  return { fetch, requests };
}
