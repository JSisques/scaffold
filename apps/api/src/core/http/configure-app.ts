import type { INestApplication } from "@nestjs/common";
import helmet from "helmet";

/** The HTTP setup that `main.ts` and the e2e tests share. */
export function configureApp(app: INestApplication): void {
  app.use(helmet());

  // GraphQL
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
}
