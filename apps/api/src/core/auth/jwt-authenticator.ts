import type { ILogger } from "@jsisques/ddd-kit/application";
import {
  type IAuthenticator,
  UnauthenticatedException,
} from "@jsisques/ddd-kit/transport";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { Inject, Injectable } from "@nestjs/common";
import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";
import { IdentityProvider } from "./identity-provider";
import { ProviderUnavailableException } from "./provider-unavailable.exception";
import { RequestGrants } from "./request-grants";
import { permissionsOf, tenantOf } from "./token-claims";

// Any other error is not the fault of the token.
const TOKEN_FAULTS = [
  errors.JWTExpired,
  errors.JWTClaimValidationFailed,
  errors.JWTInvalid,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JWKSNoMatchingKey,
  errors.JWKSMultipleMatchingKeys,
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
];

// A key that the provider withdrew is accepted for this long at most, unless the
// provider does not answer.
const KEYS_MAX_AGE_MS = 10 * 60 * 1000;
const KEYS_RETRY_MS = 30 * 1000;

/** Verifies the access tokens (JWT) of the provider, with its public keys. */
@Injectable()
export class JwtAuthenticator implements IAuthenticator {
  private keys: ReturnType<typeof createRemoteJWKSet> | undefined;
  private checkKeysAt = 0;

  constructor(
    @Inject(AUTH_CONFIG_TOKEN) private readonly config: IAuthConfig,
    private readonly provider: IdentityProvider,
    private readonly grants: RequestGrants,
    @Inject(LOGGER) private readonly logger: ILogger,
  ) {}

  async authenticate(token: string) {
    const { jwks_uri } = await this.provider.metadata();
    const payload = await this.verify(token, jwks_uri);
    const { sub: userId, exp } = payload;
    if (typeof userId !== "string" || !userId) {
      throw new UnauthenticatedException();
    }
    const tenantId = tenantOf(payload, this.config.tenantClaim);
    this.grants.grant({
      userId,
      tenantId,
      permissions: permissionsOf(payload, this.config.permissionsClaim),
      expiresAt: exp! * 1000,
    });
    return { userId, tenantId };
  }

  /** In an outage of the provider, the ones that it had. */
  private async keysOf(jwksUri: string) {
    this.keys ??= createRemoteJWKSet(new URL(jwksUri), {
      // It would stop using them. For an unknown key, it still asks again.
      cacheMaxAge: Infinity,
    });
    if (Date.now() > this.checkKeysAt && this.keys.jwks()) {
      this.checkKeysAt = Date.now() + KEYS_MAX_AGE_MS;
      try {
        await this.keys.reload();
      } catch (error) {
        this.checkKeysAt = Date.now() + KEYS_RETRY_MS;
        this.logger.log("warn", "The keys of the provider were not checked", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return this.keys;
  }

  private async verify(token: string, jwksUri: string | undefined) {
    try {
      const { payload } = await jwtVerify(token, await this.keysOf(jwksUri!), {
        issuer: this.config.issuer,
        audience: this.config.audience,
        requiredClaims: ["sub", "exp"],
      });
      return payload;
    } catch (error) {
      if (TOKEN_FAULTS.some((fault) => error instanceof fault)) {
        throw new UnauthenticatedException({ cause: error });
      }
      throw new ProviderUnavailableException(error);
    }
  }
}
