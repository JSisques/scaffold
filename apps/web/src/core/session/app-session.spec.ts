import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import type { IHttpClient } from "@jsisques/react-kit/http";
import { createQueryClient } from "@jsisques/react-kit/query";
import { describe, expect, it, vi } from "vitest";
import { createAppSession } from "./app-session";

const ORIGIN = "http://localhost:5173";

const problem = (status: number, code: string) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "boom",
    code,
  });

/** A tab at `href`, and the api answering by path. */
function setup(
  href: string,
  answers: Record<string, () => unknown> = {},
  saved?: string,
) {
  const storage = new Map(saved ? [["auth.returnTo", saved]] : []);
  const browser = {
    location: { href, origin: ORIGIN, assign: vi.fn() },
    history: { replaceState: vi.fn() },
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key),
    },
  };
  const post = vi.fn<
    (path: string, options?: { body?: unknown }) => Promise<unknown>
  >(async (path) => answers[path]?.());
  const log = vi.fn();
  const session = createAppSession({
    queryClient: createQueryClient(),
    http: { post } as unknown as IHttpClient,
    browser,
    logger: { log },
  });
  const paths = () => post.mock.calls.map(([path]) => path);
  const status = () => session.store.getState().status;
  const failure = () => session.failure.getState();
  return { session, browser, storage, post, paths, status, failure, log };
}

const token = () => ({ accessToken: "token" });

describe("createAppSession", () => {
  it("restores the session when the app starts", async () => {
    const { session, browser, paths, status } = setup(`${ORIGIN}/items`, {
      "/v1/auth/refresh": token,
    });

    await session.start();

    expect(paths()).toEqual(["/v1/auth/refresh"]);
    expect(session.store.getState().accessToken).toBe("token");
    expect(status()).toBe("signed-in");
    expect(browser.history.replaceState).not.toHaveBeenCalled();
  });

  it("is signed out when there is no session to restore", async () => {
    const { session, status, failure } = setup(`${ORIGIN}/`, {
      "/v1/auth/refresh": () => {
        throw problem(401, "UNAUTHENTICATED");
      },
    });

    await session.start();

    expect(status()).toBe("signed-out");
    expect(failure().error).toBeUndefined();
  });

  it("keeps the error of a restoration that fails, and tries it again", async () => {
    const error = problem(503, "PROVIDER_UNAVAILABLE");
    const refresh = vi
      .fn()
      .mockImplementationOnce(() => {
        throw error;
      })
      .mockImplementation(token);
    const { session, status, failure, log } = setup(`${ORIGIN}/`, {
      "/v1/auth/refresh": refresh,
    });

    await session.start();
    expect(failure().error).toBe(error);
    expect(log.mock.calls).toEqual([["warn", "The session failed", { error }]]);

    failure().retry!();
    await vi.waitFor(() => expect(status()).toBe("signed-in"));
    expect(failure().error).toBeUndefined();
  });

  it("sends the user to the provider, and remembers where they were", async () => {
    const { session, browser, storage } = setup(`${ORIGIN}/?page=2`, {
      "/v1/auth/authorization": () => ({ url: "https://idp.example/login" }),
    });

    await session.signIn();

    expect(browser.location.assign).toHaveBeenCalledWith(
      "https://idp.example/login",
    );
    expect(storage.get("auth.returnTo")).toBe(`${ORIGIN}/?page=2`);
  });

  it("signs in with the code of the callback, and goes back", async () => {
    const { session, browser, storage, post, status } = setup(
      `${ORIGIN}/auth/callback?code=c&state=s`,
      { "/v1/auth/sign-in": token },
      `${ORIGIN}/?page=2`,
    );

    const started = session.start();
    // Before anything renders, and before anyone can reload with a used code.
    expect(browser.history.replaceState).toHaveBeenCalledWith(
      null,
      "",
      `${ORIGIN}/?page=2`,
    );
    await started;

    expect(post).toHaveBeenCalledOnce();
    expect(post.mock.calls[0]).toMatchObject([
      "/v1/auth/sign-in",
      { body: { code: "c", state: "s" } },
    ]);
    expect(status()).toBe("signed-in");
    expect(storage.size).toBe(0);
  });

  it.each([
    "//evil.example/items",
    "https://evil.example/items",
    "/\\evil.example",
  ])("never goes back to another origin: %s", async (saved) => {
    const { session, browser } = setup(
      `${ORIGIN}/auth/callback?code=c&state=s`,
      { "/v1/auth/sign-in": token },
      saved,
    );

    await session.start();

    expect(browser.history.replaceState).toHaveBeenCalledWith(
      null,
      "",
      `${ORIGIN}/`,
    );
  });

  it.each([
    ["the provider refuses", "?error=access_denied&state=s", "SIGN_IN_FAILED"],
    ["the api refuses", "?code=used&state=s", "UNAUTHENTICATED"],
  ])(
    "shows the error when %s, and signs in again",
    async (_name, query, code) => {
      const { session, paths, failure } = setup(
        `${ORIGIN}/auth/callback${query}`,
        {
          "/v1/auth/sign-in": () => {
            throw problem(401, "UNAUTHENTICATED");
          },
          "/v1/auth/authorization": () => ({ url: "https://idp.example" }),
        },
      );

      await session.start();
      expect(failure().error).toMatchObject({ code });

      failure().retry!();
      await vi.waitFor(() =>
        expect(paths().at(-1)).toBe("/v1/auth/authorization"),
      );
    },
  );

  it("signs out, also when the server fails, which it says", async () => {
    const error = problem(500, "INTERNAL_ERROR");
    const { session, paths, status, failure } = setup(`${ORIGIN}/`, {
      "/v1/auth/refresh": token,
      "/v1/auth/sign-out": () => {
        throw error;
      },
    });
    await session.start();

    await session.signOut();

    expect(paths().at(-1)).toBe("/v1/auth/sign-out");
    expect(status()).toBe("signed-out");
    expect(failure().error).toBe(error);
  });
});
