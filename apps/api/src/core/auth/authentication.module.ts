import { AUTHORIZER } from "@jsisques/nestjs-kit/auth";
import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { AUTHENTICATOR } from "@jsisques/nestjs-kit/mcp";
import { Module } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { loadAuthConfig } from "@/core/config/auth-config";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import { IdentityProvider } from "./identity-provider";
import { JwtAuthenticator } from "./jwt-authenticator";
import { ProviderUnavailableException } from "./provider-unavailable.exception";
import { RequestGrants } from "./request-grants";
import { TokenAuthorizer } from "./token-authorizer";

const CORE_MODULES = [
  HttpErrorsModule.forFeature({ [ProviderUnavailableException.CODE]: 503 }),
];

const CORE_PROVIDERS = [
  {
    provide: AUTH_CONFIG_TOKEN,
    useFactory: () => loadAuthConfig(process.env),
  },
  IdentityProvider,
  RequestGrants,
  JwtAuthenticator,
  { provide: AUTHORIZER, useClass: TokenAuthorizer },
];

// setup:if mcp
const MCP_PROVIDERS = [
  { provide: AUTHENTICATOR, useExisting: JwtAuthenticator },
];
// setup:end

const EXPORTS = [AUTH_CONFIG_TOKEN, IdentityProvider, RequestGrants];

/** Who calls, and what they may do, as the tokens of the provider say. */
@Module({
  imports: [...CORE_MODULES],
  providers: [
    ...CORE_PROVIDERS,
    ...MCP_PROVIDERS, // setup:if mcp
  ],
  exports: [...EXPORTS],
})
export class AuthenticationModule {
  constructor(host: HttpAdapterHost, grants: RequestGrants) {
    // As `ContextModule`: a module middleware would not be around every route.
    host.init$.subscribe(() => {
      host.httpAdapter?.use(
        (_request: unknown, _response: unknown, next: () => void) =>
          grants.run(next),
      );
    });
  }
}
