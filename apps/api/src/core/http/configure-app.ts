import type { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";
import { APP_CONFIG_TOKEN } from "@/core/config/app-config-token.constants";
import type { IAppConfig } from "@/core/config/load-config";
import { drainConnections } from "@/core/http/drain-connections";
import { REST_VERSIONING } from "@/core/http/rest-versioning.constants";

/** The HTTP setup that `main.ts` and the e2e tests share. */
export function configureApp(app: NestExpressApplication): void {
  // Only they can say the address of the client, in `X-Forwarded-For`.
  const { trustedProxies } = app.get<IAppConfig>(APP_CONFIG_TOKEN);
  app.set("trust proxy", trustedProxies);

  drainConnections(app);

  app.use(helmet());

  // setup:if versioned
  app.enableVersioning(REST_VERSIONING);
  // setup:end

  // setup:if graphql
  // GraphiQL, which is only served outside production, has an inline script and
  // loads the others from unpkg.
  if (process.env["NODE_ENV"] !== "production") {
    app.use(
      "/graphql",
      helmet.contentSecurityPolicy({
        directives: {
          "script-src": ["'self'", "'unsafe-inline'", "https://unpkg.com"],
          // It would send the queries of the page to https, which is not there.
          "upgrade-insecure-requests": null,
        },
      }),
    );
  }
  // setup:end
}
