import { Module } from "@nestjs/common";
import { AuthenticationModule } from "@/core/auth/authentication.module";
import { loadSessionConfig } from "@/core/config/session-config";
import { SESSION_CONFIG_TOKEN } from "@/core/config/session-config-token.constants";
import { ProviderSession } from "./provider-session";
import { SessionController } from "./session.controller";
import { SessionCookies } from "./session-cookies";
import { WebOriginGuard } from "./web-origin.guard";

const CORE_MODULES = [AuthenticationModule];

const REST_CONTROLLERS = [SessionController];
const REST_PROVIDERS = [
  {
    provide: SESSION_CONFIG_TOKEN,
    useFactory: () => loadSessionConfig(process.env),
  },
  ProviderSession,
  SessionCookies,
  WebOriginGuard,
];

/** Signs the users of the web app in and out, over REST. */
@Module({
  imports: [...CORE_MODULES],
  controllers: [...REST_CONTROLLERS],
  providers: [...REST_PROVIDERS],
})
export class SessionModule {}
