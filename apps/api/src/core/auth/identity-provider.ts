import { Inject, Injectable } from "@nestjs/common";
import {
  allowInsecureRequests,
  discovery,
  type ServerMetadata,
} from "openid-client";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import { type IAuthConfig, isProtected } from "@/core/config/auth-config";
import { PROVIDER_TIMEOUT } from "./provider-timeout.constants";
import { ProviderUnavailableException } from "./provider-unavailable.exception";

/** What the provider says about itself, asked for when it is first needed. */
@Injectable()
export class IdentityProvider {
  private discovered: Promise<ServerMetadata> | undefined;

  constructor(
    @Inject(AUTH_CONFIG_TOKEN) private readonly config: IAuthConfig,
  ) {}

  metadata(): Promise<ServerMetadata> {
    this.discovered ??= this.discover().catch((error: unknown) => {
      // The next request asks again.
      this.discovered = undefined;
      throw new ProviderUnavailableException(error);
    });
    return this.discovered;
  }

  private async discover(): Promise<ServerMetadata> {
    const issuer = new URL(this.config.issuer);
    // Discovery needs a client id, which it does not send.
    const found = await discovery(
      issuer,
      this.config.audience,
      undefined,
      undefined,
      // The configuration only accepts http for a loopback host.
      {
        execute: issuer.protocol === "http:" ? [allowInsecureRequests] : [],
        timeout: PROVIDER_TIMEOUT,
      },
    );
    const metadata = found.serverMetadata();
    if (!isProtected(metadata.jwks_uri ?? "")) {
      throw new Error("The jwks_uri of the provider is not https");
    }
    return metadata;
  }
}
