import { Inject, Injectable } from "@nestjs/common";
import type { ISessionConfig } from "@/core/config/session-config";
import { SESSION_CONFIG_TOKEN } from "@/core/config/session-config-token.constants";
import type { ISignInTransaction } from "./sign-in-transaction";

/** The part of the response of Express that writes cookies. */
export interface ICookieResponse {
  cookie(name: string, value: string, options: object): unknown;
  clearCookie(name: string, options: object): unknown;
}

const REFRESH = "auth_refresh";
const SIGN_IN = "auth_sign_in";
// The time that the user has to sign in at the provider.
const SIGN_IN_MS = 10 * 60 * 1000;

function read(header: string | undefined, name: string): string | undefined {
  const pair = header
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  try {
    return pair && decodeURIComponent(pair.slice(name.length + 1));
  } catch {
    return undefined;
  }
}

/** The two cookies of a session. JavaScript sees none of them. */
@Injectable()
export class SessionCookies {
  private readonly options;

  constructor(@Inject(SESSION_CONFIG_TOKEN) config: ISessionConfig) {
    this.options = {
      httpOnly: true,
      sameSite: "strict",
      secure: config.redirectUri.startsWith("https:"),
      // The one that the browser sees: the web app serves the api under `/api`.
      path: "/api/v1/auth",
    };
  }

  refreshToken(header: string | undefined): string | undefined {
    return read(header, REFRESH);
  }

  /** It lasts as long as the session of the browser. */
  keepRefreshToken(response: ICookieResponse, token: string): void {
    response.cookie(REFRESH, token, this.options);
  }

  forgetRefreshToken(response: ICookieResponse): void {
    response.clearCookie(REFRESH, this.options);
  }

  transaction(header: string | undefined): ISignInTransaction | undefined {
    const value = read(header, SIGN_IN);
    if (!value) return undefined;
    const [state, nonce, verifier] = value.split(".");
    return state && nonce && verifier ? { state, nonce, verifier } : undefined;
  }

  keepTransaction(
    response: ICookieResponse,
    { state, nonce, verifier }: ISignInTransaction,
  ): void {
    // The three are base64url, which has no dot.
    response.cookie(SIGN_IN, `${state}.${nonce}.${verifier}`, {
      ...this.options,
      maxAge: SIGN_IN_MS,
    });
  }

  forgetTransaction(response: ICookieResponse): void {
    response.clearCookie(SIGN_IN, this.options);
  }
}
