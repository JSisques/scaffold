// The session of the web app. Needs the migrations applied.
import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  AUDIENCE,
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI,
  testProvider,
} from "./fake-provider";
import { startApp } from "./start-app";

const ORIGIN = new URL(REDIRECT_URI).origin;
const PATH = "/api/v1/auth";

type Provider = Awaited<ReturnType<typeof testProvider>>;

interface IPost {
  body?: object;
  cookie?: string;
  origin?: string | null;
}

const post = (
  app: INestApplication,
  endpoint: string,
  { body, cookie, origin = ORIGIN }: IPost = {},
) => {
  const test = request(app.getHttpServer()).post(`/v1/auth/${endpoint}`);
  if (origin !== null) test.set("origin", origin);
  if (cookie) test.set("cookie", cookie);
  return body ? test.send(body) : test;
};

const setCookies = (headers: Record<string, unknown>) =>
  (headers["set-cookie"] as string[] | undefined) ?? [];

const cookieOf = (headers: Record<string, unknown>, name: string) =>
  setCookies(headers).find((cookie) => cookie.startsWith(`${name}=`));

/** `name=value`, as the browser sends it back. */
const pair = (cookie: string) => cookie.split(";")[0]!;

const valueOf = (cookie: string) =>
  decodeURIComponent(pair(cookie).split("=")[1]!);

const attributes = (cookie: string) => cookie.split("; ").slice(1);

/** What a cleared cookie looks like. */
const cleared = (name: string) =>
  expect.stringMatching(
    new RegExp(`^${name}=; Path=${PATH}; Expires=Thu, 01 Jan 1970`),
  );

async function start(app: INestApplication) {
  const { body, headers } = await post(app, "authorization").expect(200);
  const url = body.url as string;
  return {
    url,
    state: new URL(url).searchParams.get("state")!,
    cookie: pair(cookieOf(headers, "auth_sign_in")!),
    headers,
  };
}

async function signIn(app: INestApplication, provider: Provider) {
  const { url, state, cookie } = await start(app);
  const code = provider.authorize(url);
  const response = await post(app, "sign-in", {
    body: { code, state },
    cookie,
  }).expect(200);
  const refresh = cookieOf(response.headers, "auth_refresh")!;
  return { code, response, refresh, cookie: pair(refresh) };
}

describe("Session of the web app (e2e)", () => {
  let app: INestApplication;
  let provider: Provider;
  const logged: unknown[] = [];
  // What must not be in the logs.
  const unloggable: string[] = [CLIENT_SECRET];

  beforeAll(async () => {
    app = await startApp();
    provider = await testProvider();
    const logger = app.get<ILogger>(LOGGER);
    const log = logger.log.bind(logger);
    vi.spyOn(logger, "log").mockImplementation((...entry) => {
      logged.push(entry);
      log(...entry);
    });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it("sends the user to the provider, with PKCE, state and nonce", async () => {
    const { url, headers } = await start(app);

    const { origin, pathname, searchParams } = new URL(url);
    expect(origin + pathname).toBe(`${provider.issuer}/authorize`);
    expect(Object.fromEntries(searchParams)).toEqual({
      response_type: "code",
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      scope: "openid offline_access",
      audience: AUDIENCE,
      state: expect.stringMatching(/.{20,}/),
      nonce: expect.stringMatching(/.{20,}/),
      code_challenge: expect.stringMatching(/.{40,}/),
      code_challenge_method: "S256",
    });
    expect(headers["cache-control"]).toBe("no-store");
    const cookie = cookieOf(headers, "auth_sign_in")!;
    expect(attributes(cookie)).toEqual(
      expect.arrayContaining([
        "Max-Age=600",
        `Path=${PATH}`,
        "HttpOnly",
        "SameSite=Strict",
      ]),
    );
    expect(attributes(cookie)).not.toContain("Secure");
  });

  it("signs in: an access token, and the refresh token in a cookie only", async () => {
    const { code, response, refresh } = await signIn(app, provider);
    unloggable.push(code, valueOf(refresh), response.body.accessToken);

    expect(response.body).toEqual({ accessToken: expect.any(String) });
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(provider.refreshTokens).toContain(valueOf(refresh));
    // It lasts as long as the session of the browser.
    expect(attributes(refresh)).toEqual([
      `Path=${PATH}`,
      "HttpOnly",
      "SameSite=Strict",
    ]);
    expect(cookieOf(response.headers, "auth_sign_in")).toEqual(
      cleared("auth_sign_in"),
    );
    await request(app.getHttpServer())
      .get("/v1/notes")
      .auth(response.body.accessToken, { type: "bearer" })
      .expect(200);
  });

  it.each([
    ["a state that is not the one it sent", { state: "forged" }, true],
    ["no cookie", {}, false],
    ["a code that the provider rejects", { code: "used" }, true],
  ])("refuses a sign in with %s", async (_name, change, withCookie) => {
    const { url, state, cookie } = await start(app);
    const body = { code: provider.authorize(url), state, ...change };

    const response = await post(app, "sign-in", {
      body,
      ...(withCookie && { cookie }),
    }).expect(401);

    expect(response.body).toMatchObject({ code: "UNAUTHENTICATED" });
    expect(cookieOf(response.headers, "auth_refresh")).toBeUndefined();
  });

  it("ends the session of before when the provider gives no refresh token", async () => {
    const before = await signIn(app, provider);
    const { url, state, cookie } = await start(app);
    provider.givesRefreshTokens = false;

    const { headers } = await post(app, "sign-in", {
      body: { code: provider.authorize(url), state },
      cookie: `${cookie}; ${before.cookie}`,
    }).expect(200);
    provider.givesRefreshTokens = true;

    expect(setCookies(headers)).toContainEqual(cleared("auth_refresh"));
  });

  it("does not ask the provider for a forged state", async () => {
    const { url, cookie } = await start(app);
    const code = provider.authorize(url);
    provider.requests.length = 0;

    await post(app, "sign-in", {
      body: { code, state: "forged" },
      cookie,
    }).expect(401);

    expect(provider.requests).not.toContain("/token");
  });

  it("refuses an ID token with another nonce", async () => {
    const { url, state, cookie } = await start(app);
    const forged = new URL(url);
    forged.searchParams.set("nonce", "another");
    const code = provider.authorize(forged.href);

    const response = await post(app, "sign-in", {
      body: { code, state },
      cookie,
    }).expect(401);

    expect(cookieOf(response.headers, "auth_refresh")).toBeUndefined();
  });

  it("refuses a sign in without a code", async () => {
    const response = await post(app, "sign-in", {
      body: { state: "a" },
    }).expect(400);

    expect(response.body).toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("renews the access token, and stores the new refresh token", async () => {
    const { cookie } = await signIn(app, provider);

    const response = await post(app, "refresh", { cookie }).expect(200);

    expect(response.body).toEqual({ accessToken: expect.any(String) });
    const next = cookieOf(response.headers, "auth_refresh")!;
    expect(pair(next)).not.toBe(cookie);
    expect(attributes(next)).toEqual([
      `Path=${PATH}`,
      "HttpOnly",
      "SameSite=Strict",
    ]);
    await post(app, "refresh", { cookie: pair(next) }).expect(200);
    await post(app, "refresh", { cookie }).expect(401);
    unloggable.push(valueOf(next), response.body.accessToken);
  });

  it("keeps the refresh token of a provider that gives no new one", async () => {
    const { cookie } = await signIn(app, provider);
    provider.rotates = false;

    const response = await post(app, "refresh", { cookie }).expect(200);
    provider.rotates = true;

    expect(setCookies(response.headers)).toEqual([]);
  });

  it.each([
    ["no cookie", undefined],
    ["a refresh token that the provider rejects", "auth_refresh=revoked"],
  ])("answers 401 and deletes the cookie with %s", async (_name, cookie) => {
    const response = await post(app, "refresh", {
      ...(cookie && { cookie }),
    }).expect(401);

    expect(response.body).toMatchObject({ code: "UNAUTHENTICATED" });
    expect(cookieOf(response.headers, "auth_refresh")).toEqual(
      cleared("auth_refresh"),
    );
  });

  it("answers 503 and keeps the session while the provider is down", async () => {
    const { cookie } = await signIn(app, provider);
    const { url, state, cookie: transaction } = await start(app);
    const code = provider.authorize(url);
    provider.down = true;

    const response = await post(app, "refresh", { cookie }).expect(503);
    const exchange = await post(app, "sign-in", {
      body: { code, state },
      cookie: transaction,
    }).expect(503);
    provider.down = false;

    expect(response.body).toMatchObject({ code: "PROVIDER_UNAVAILABLE" });
    expect(setCookies(response.headers)).toEqual([]);
    expect(setCookies(exchange.headers)).toEqual([]);
    await post(app, "refresh", { cookie }).expect(200);
  });

  it("signs out: revokes the refresh token and deletes the cookie", async () => {
    const { cookie, refresh } = await signIn(app, provider);

    const response = await post(app, "sign-out", { cookie }).expect(204);

    expect(cookieOf(response.headers, "auth_refresh")).toEqual(
      cleared("auth_refresh"),
    );
    expect(provider.refreshTokens).not.toContain(valueOf(refresh));
  });

  it.each(["failRevocation", "down"] as const)(
    "signs out although the revocation fails: provider %s",
    async (fault) => {
      const { cookie } = await signIn(app, provider);
      provider[fault] = true;

      const response = await post(app, "sign-out", { cookie }).expect(204);
      provider[fault] = false;

      expect(cookieOf(response.headers, "auth_refresh")).toEqual(
        cleared("auth_refresh"),
      );
    },
  );

  it("signs out in a few seconds when the provider never answers", async () => {
    const { cookie } = await signIn(app, provider);
    provider.hangs = true;

    try {
      const { headers } = await post(app, "sign-out", { cookie })
        .timeout(9_000)
        .expect(204);
      expect(setCookies(headers)).toContainEqual(cleared("auth_refresh"));
    } finally {
      provider.hangs = false;
    }
  }, 15_000);

  it("signs out without a session", async () => {
    const response = await post(app, "sign-out").expect(204);

    expect(cookieOf(response.headers, "auth_refresh")).toEqual(
      cleared("auth_refresh"),
    );
  });

  it.each(["authorization", "sign-in", "refresh", "sign-out"])(
    "refuses %s from another origin, and changes nothing",
    async (endpoint) => {
      const { cookie, refresh } = await signIn(app, provider);
      provider.requests.length = 0;

      for (const origin of [null, "https://attacker.example", "null"]) {
        const response = await post(app, endpoint, {
          origin,
          cookie,
          body: { code: "a", state: "b" },
        }).expect(403);

        expect(response.body).toMatchObject({ code: "FORBIDDEN" });
        expect(setCookies(response.headers)).toEqual([]);
      }
      expect(provider.requests).toEqual([]);
      expect(provider.refreshTokens).toContain(valueOf(refresh));
    },
  );

  // Last: it reads what the others logged.
  it("logs no token, code or client secret", () => {
    const logs = JSON.stringify(logged, (_key, value: unknown) =>
      value instanceof Error
        ? { ...value, message: value.message, cause: value.cause }
        : value,
    );

    expect(logged.length).toBeGreaterThan(0);
    expect(unloggable.length).toBeGreaterThan(3);
    for (const value of unloggable) expect(logs).not.toContain(value);
  });
});

describe("Session settings (e2e)", () => {
  it("marks the cookies Secure when the web app is on https", async () => {
    vi.stubEnv("AUTH_REDIRECT_URI", "https://app.example/auth/callback");
    const app = await startApp();

    const { headers } = await post(app, "authorization", {
      origin: "https://app.example",
    }).expect(200);

    expect(attributes(cookieOf(headers, "auth_sign_in")!)).toContain("Secure");
    vi.unstubAllEnvs();
    await app.close();
  });

  it("answers 503 and keeps the cookie when the client is not accepted", async () => {
    const provider = await testProvider();
    vi.stubEnv("AUTH_CLIENT_ID", "unknown-client");
    const app = await startApp();
    provider.refreshTokens.add("kept");

    const response = await post(app, "refresh", {
      cookie: "auth_refresh=kept",
    }).expect(503);

    expect(setCookies(response.headers)).toEqual([]);
    vi.unstubAllEnvs();
    await app.close();
  });

  it.each(["AUTH_CLIENT_ID", "AUTH_CLIENT_SECRET", "AUTH_REDIRECT_URI"])(
    "does not start without %s",
    async (name) => {
      await testProvider();
      vi.stubEnv(name, "");

      await expect(startApp()).rejects.toThrow(`Missing ${name}`);
      vi.unstubAllEnvs();
    },
  );
});
