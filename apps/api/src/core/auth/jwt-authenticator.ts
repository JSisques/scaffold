import {
  type IAuthenticator,
  UnauthenticatedException,
} from "@jsisques/ddd-kit/transport";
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

/** Verifies the access tokens (JWT) of the provider, with its public keys. */
@Injectable()
export class JwtAuthenticator implements IAuthenticator {
  private keys: ReturnType<typeof createRemoteJWKSet> | undefined;

  constructor(
    @Inject(AUTH_CONFIG_TOKEN) private readonly config: IAuthConfig,
    private readonly provider: IdentityProvider,
    private readonly grants: RequestGrants,
  ) {}

  async authenticate(token: string) {
    const { jwks_uri } = await this.provider.metadata();
    const payload = await this.verify(token, jwks_uri);
    const { sub: userId } = payload;
    if (typeof userId !== "string" || !userId) {
      throw new UnauthenticatedException();
    }
    const tenantId = tenantOf(payload, this.config.tenantClaim);
    this.grants.grant({
      userId,
      tenantId,
      permissions: permissionsOf(payload, this.config.permissionsClaim),
    });
    return { userId, tenantId };
  }

  private async verify(token: string, jwksUri: string | undefined) {
    try {
      this.keys ??= createRemoteJWKSet(new URL(jwksUri!));
      const { payload } = await jwtVerify(token, this.keys, {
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
