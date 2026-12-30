import { UnauthenticatedException } from "@jsisques/ddd-kit/transport";
import { Inject, Injectable } from "@nestjs/common";
import {
  allowInsecureRequests,
  authorizationCodeGrant,
  buildAuthorizationUrl,
  calculatePKCECodeChallenge,
  ClientError,
  ClientSecretBasic,
  Configuration,
  randomNonce,
  randomPKCECodeVerifier,
  randomState,
  refreshTokenGrant,
  ResponseBodyError,
  tokenRevocation,
} from "openid-client";
import { IdentityProvider } from "@/core/auth/identity-provider";
import { PROVIDER_TIMEOUT_SECONDS } from "@/core/auth/provider-timeout.constants";
import { ProviderUnavailableException } from "@/core/auth/provider-unavailable.exception";
import type { IAuthConfig } from "@/core/config/auth-config";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { ISessionConfig } from "@/core/config/session-config";
import { SESSION_CONFIG_TOKEN } from "@/core/config/session-config-token.constants";
import type { ISignInTransaction } from "./sign-in-transaction";

export interface ISessionTokens {
  accessToken: string;
  /** None when the provider keeps the one it gave before, or gives none. */
  refreshToken: string | undefined;
}

// The code or the refresh token, or the ID token of another sign in. Anything
// else, such as a wrong client secret, says nothing about the user.
const isRejection = (error: unknown) =>
  (error instanceof ResponseBodyError && error.error === "invalid_grant") ||
  (error instanceof ClientError &&
    error.code === "OAUTH_JWT_CLAIM_COMPARISON_FAILED");

/** Signs users in at the provider, as the client of the web app. */
@Injectable()
export class ProviderSession {
  constructor(
    @Inject(AUTH_CONFIG_TOKEN) private readonly auth: IAuthConfig,
    @Inject(SESSION_CONFIG_TOKEN) private readonly config: ISessionConfig,
    private readonly provider: IdentityProvider,
  ) {}

  /** Where to send the user, and what to check when they come back. */
  async start(): Promise<{ url: string; transaction: ISignInTransaction }> {
    const client = await this.client();
    const transaction = {
      state: randomState(),
      nonce: randomNonce(),
      verifier: randomPKCECodeVerifier(),
    };
    const url = buildAuthorizationUrl(client, {
      redirect_uri: this.config.redirectUri,
      scope: this.config.scope,
      // Auth0 needs it to give a JWT for this api. The others ignore it.
      audience: this.auth.audience,
      state: transaction.state,
      nonce: transaction.nonce,
      code_challenge: await calculatePKCECodeChallenge(transaction.verifier),
      code_challenge_method: "S256",
    });
    return { url: url.href, transaction };
  }

  async exchange(
    code: string,
    transaction: ISignInTransaction,
  ): Promise<ISessionTokens> {
    const client = await this.client();
    const callback = new URL(this.config.redirectUri);
    callback.searchParams.set("code", code);
    callback.searchParams.set("state", transaction.state);
    // Some providers say who they are in the callback (RFC 9207), and the
    // library then asks for it. It tells providers apart: here there is one.
    callback.searchParams.set("iss", client.serverMetadata().issuer);
    return this.tokens(() =>
      authorizationCodeGrant(client, callback, {
        pkceCodeVerifier: transaction.verifier,
        expectedState: transaction.state,
        expectedNonce: transaction.nonce,
        idTokenExpected: true,
      }),
    );
  }

  async refresh(refreshToken: string): Promise<ISessionTokens> {
    const client = await this.client();
    return this.tokens(() => refreshTokenGrant(client, refreshToken));
  }

  /** Ends the refresh token at the provider, if it can. */
  async revoke(refreshToken: string): Promise<void> {
    const client = await this.client();
    if (!client.serverMetadata().revocation_endpoint) return;
    await tokenRevocation(client, refreshToken, {
      token_type_hint: "refresh_token",
    });
  }

  private async client(): Promise<Configuration> {
    const client = new Configuration(
      await this.provider.metadata(),
      this.config.clientId,
      undefined,
      // Every provider has to accept it.
      ClientSecretBasic(this.config.clientSecret),
    );
    client.timeout = PROVIDER_TIMEOUT_SECONDS;
    // The configuration only accepts http for a loopback host.
    if (this.auth.issuer.startsWith("http:")) allowInsecureRequests(client);
    return client;
  }

  private async tokens(
    grant: () => Promise<{ access_token: string; refresh_token?: string }>,
  ): Promise<ISessionTokens> {
    try {
      const { access_token, refresh_token } = await grant();
      return { accessToken: access_token, refreshToken: refresh_token };
    } catch (error) {
      if (isRejection(error)) {
        throw new UnauthenticatedException({ cause: error });
      }
      throw new ProviderUnavailableException(error);
    }
  }
}
