import type { ILogger } from "@jsisques/ddd-kit/application";
import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import type { IHttpClient } from "@jsisques/react-kit/http";
import { createSession, type ISession } from "@jsisques/react-kit/session";
import type { QueryClient } from "@tanstack/react-query";
import { createStore, type StoreApi } from "zustand/vanilla";
import type {
  AccessTokenResponseDto,
  AuthorizationResponseDto,
  SessionControllerSignInV1Payload,
} from "@/core/api/api.types";

/** Where the provider sends the user back: the `AUTH_REDIRECT_URI` of the api. */
const CALLBACK_PATH = "/auth/callback";
const RETURN_TO_KEY = "auth.returnTo";

/** What failed outside a screen, and how to try it again. */
export interface IFailure {
  readonly error?: unknown;
  readonly retry?: (() => void) | undefined;
}

/** The part of `window` that signing in uses. */
export interface IBrowser {
  readonly location: {
    readonly href: string;
    readonly origin: string;
    assign(url: string): void;
  };
  readonly history: Pick<History, "replaceState">;
  readonly sessionStorage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
}

export interface IAppSession {
  readonly store: ISession<unknown>["store"];
  readonly failure: Pick<
    StoreApi<IFailure>,
    "getState" | "getInitialState" | "subscribe"
  >;
  /** Finishes a sign in or restores the session. Call it once, before rendering. */
  readonly start: () => Promise<void>;
  /** For `onUnauthorized` of the clients. */
  readonly refresh: () => Promise<boolean>;
  /** Sends the user to the provider. */
  readonly signIn: () => Promise<void>;
  readonly signOut: () => Promise<void>;
}

export interface IAppSessionOptions {
  readonly queryClient: Pick<QueryClient, "clear">;
  /** A client without `onUnauthorized`. */
  readonly http: IHttpClient;
  readonly browser: IBrowser;
  readonly logger: ILogger;
}

// Each session request waits for the one before, so none can hang.
const timeLimit = () => AbortSignal.timeout(10_000);

/** Only a page of the app, whatever was saved. */
function returnUrl(saved: string | null, origin: string): string {
  if (saved && URL.canParse(saved, origin)) {
    const url = new URL(saved, origin);
    if (url.origin === origin) return url.href;
  }
  return `${origin}/`;
}

/** The session of the app, which signs in through the api. */
export function createAppSession({
  queryClient,
  http,
  browser,
  logger,
}: IAppSessionOptions): IAppSession {
  const session = createSession<SessionControllerSignInV1Payload>({
    queryClient,
    port: {
      signIn: (body) =>
        http.post<AccessTokenResponseDto>("/v1/auth/sign-in", {
          body,
          signal: timeLimit(),
        }),
      refresh: () =>
        http.post<AccessTokenResponseDto>("/v1/auth/refresh", {
          signal: timeLimit(),
        }),
      signOut: () =>
        http.post<void>("/v1/auth/sign-out", { signal: timeLimit() }),
    },
  });
  const failure = createStore<IFailure>(() => ({}));

  // Never rejects: the error is shown with a retry.
  async function attempt(
    action: () => Promise<unknown>,
    retry: () => Promise<unknown> = action,
  ): Promise<void> {
    failure.setState({}, true);
    try {
      await action();
    } catch (error) {
      logger.log("warn", "The session failed", { error });
      failure.setState({
        error,
        retry: () => void attempt(retry),
      });
    }
  }

  async function authorize() {
    const { url } = await http.post<AuthorizationResponseDto>(
      "/v1/auth/authorization",
      { signal: timeLimit() },
    );
    browser.sessionStorage.setItem(RETURN_TO_KEY, browser.location.href);
    browser.location.assign(url);
  }

  function start(): Promise<void> {
    const { pathname, searchParams } = new URL(browser.location.href);
    if (pathname !== CALLBACK_PATH) return attempt(session.refresh);

    const saved = browser.sessionStorage.getItem(RETURN_TO_KEY);
    browser.sessionStorage.removeItem(RETURN_TO_KEY);
    // Before the request: a code only works once.
    browser.history.replaceState(
      null,
      "",
      returnUrl(saved, browser.location.origin),
    );

    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const refused = searchParams.get("error");
    if (refused) {
      return attempt(async () => {
        throw new ProblemDetailsError({
          type: "about:blank",
          title: "Sign in failed",
          status: 401,
          detail: refused,
          code: "SIGN_IN_FAILED",
        });
      }, authorize);
    }
    if (code && state) {
      return attempt(() => session.signIn({ code, state }), authorize);
    }
    return attempt(session.refresh);
  }

  return {
    store: session.store,
    failure,
    start,
    refresh: session.refresh,
    signIn: () => attempt(authorize),
    signOut: () => attempt(session.signOut),
  };
}
