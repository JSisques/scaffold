import { Module } from "@nestjs/common";
import { AuthenticationModule } from "@/core/auth/authentication.module";
import { loadSessionConfig } from "@/core/config/session-config";
import { SESSION_CONFIG_TOKEN } from "@/core/config/session-config-token.constants";
import { ProviderSession } from "./provider-session";
import { SessionController } from "./session.controller";
import { SessionCookies } from "./session-cookies";
import { WebOriginGuard } from "./web-origin.guard";

/** Signs the users of the web app in and out, over REST. */
@Module({
  imports: [AuthenticationModule],
  controllers: [SessionController],
  providers: [
    {
      provide: SESSION_CONFIG_TOKEN,
      useFactory: () => loadSessionConfig(process.env),
    },
    ProviderSession,
    SessionCookies,
    WebOriginGuard,
  ],
})
export class SessionModule {}
