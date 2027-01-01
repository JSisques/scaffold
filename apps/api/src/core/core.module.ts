import { AuthModule } from "@jsisques/nestjs-kit/auth";
import { ContextModule } from "@jsisques/nestjs-kit/context";
import { CqrsModule } from "@jsisques/nestjs-kit/cqrs";
import { GraphqlModule } from "@jsisques/nestjs-kit/graphql";
import { HealthModule } from "@jsisques/nestjs-kit/health";
import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { JobsModule } from "@jsisques/nestjs-kit/jobs";
import { LoggingModule } from "@jsisques/nestjs-kit/logging";
import { McpModule } from "@jsisques/nestjs-kit/mcp";
import { MetricsModule } from "@jsisques/nestjs-kit/metrics";
import {
  ENTITY_MANAGER_MIDDLEWARE,
  UNIT_OF_WORK_MIDDLEWARE,
} from "@jsisques/nestjs-kit/mikro-orm";
import { MessagingModule } from "@jsisques/nestjs-kit/messaging";
import { RateLimitModule } from "@jsisques/nestjs-kit/rate-limit";
import { TracingModule } from "@jsisques/nestjs-kit/tracing";
import { Module } from "@nestjs/common";
import { AuthenticationModule } from "./auth/authentication.module";
import { JwtAuthenticator } from "./auth/jwt-authenticator";
import { ClockModule } from "./clock/clock.module";
import { ConfigModule } from "./config/config.module";
import { resolveMetricsToken } from "./config/metrics-token";
import { resolveRateLimit } from "./config/rate-limit";
import { resolveRedisUrl } from "./config/redis-url";
import { DatabaseModule } from "./database/database.module";
import { RootResolver } from "./graphql/root.resolver";
import { versionNeutral } from "./http/version-neutral";
import { SessionModule } from "./session/session.module";
import { TracingSdk } from "./tracing/tracing-sdk";
import { TracingShutdown } from "./tracing/tracing-shutdown";

// Without a token there are no metrics: neither the route nor the recording.
const metricsToken = resolveMetricsToken(process.env["METRICS_TOKEN"]);
// setup:if events
const redisUrl = resolveRedisUrl(process.env["REDIS_URL"]);
// setup:end

// setup:if mcp
const mcpModule = McpModule.forRoot({
  server: { name: "api", version: "1.0.0" },
});
versionNeutral(mcpModule); // setup:if versioned
// setup:end

const CORE_MODULES = [
  ConfigModule,
  ContextModule,
  LoggingModule.forRoot(),
  DatabaseModule,
  CqrsModule.forRoot({
    commandMiddlewares: [UNIT_OF_WORK_MIDDLEWARE],
    queryMiddlewares: [ENTITY_MANAGER_MIDDLEWARE],
    eventMiddlewares: [ENTITY_MANAGER_MIDDLEWARE],
  }),
  HttpErrorsModule.forRoot(),
  AuthenticationModule,
  // Every route, resolver and procedure asks for a token, unless it is public.
  AuthModule.forRoot({
    credentials: { api: { authenticator: JwtAuthenticator } },
  }),
  HealthModule.forRoot(),
  ...(metricsToken ? [MetricsModule.forRoot({ token: metricsToken })] : []),
  ...(TracingSdk.instance ? [TracingModule] : []),
  // One count for each client over every transport, in memory.
  RateLimitModule.forRoot({
    limit: resolveRateLimit(process.env["RATE_LIMIT"]),
    windowMs: 60_000,
  }),
  ClockModule,
  SessionModule, // setup:if web
  // setup:if graphql
  GraphqlModule.forRoot({
    autoSchemaFile: true,
    maxComplexity: 100,
  }),
  // setup:end
  mcpModule, // setup:if mcp
  // setup:if jobs
  JobsModule.forRootAsync({
    useFactory: () => ({
      backend: {
        type: "redis",
        url: resolveRedisUrl(process.env["REDIS_URL"]),
      },
      prefix: "api",
    }),
  }),
  // setup:end
  // setup:if events
  MessagingModule.forRoot({
    backend: { type: "redis", url: redisUrl },
    // One queue for each application that listens: this one is `api`.
    relay: { queues: ["api"] },
    consumer: { queue: "api" },
  }),
  // setup:end
];

const CORE_PROVIDERS = [
  ...(TracingSdk.instance ? [TracingShutdown] : []),
  RootResolver, // setup:if graphql
];

/** The technical setup of the app, with no business rules. */
@Module({
  imports: [...CORE_MODULES],
  providers: [...CORE_PROVIDERS],
})
export class CoreModule {}
