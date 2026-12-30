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
import { TrpcModule } from "@jsisques/nestjs-kit/trpc";
import { Module } from "@nestjs/common";
import { APP_ROUTER } from "./app-router.constants";
import { ActivityModule } from "./contexts/activity/activity.module";
// Jobs
import { NoteReportsModule } from "./contexts/note-reports/note-reports.module";
import { NotesModule } from "./contexts/notes/notes.module";
import { AuthenticationModule } from "./core/auth/authentication.module";
import { JwtAuthenticator } from "./core/auth/jwt-authenticator";
import { ClockModule } from "./core/clock/clock.module";
import { ConfigModule } from "./core/config/config.module";
import { resolveMetricsToken } from "./core/config/metrics-token";
import { resolveRateLimit } from "./core/config/rate-limit";
import { resolveRedisUrl } from "./core/config/redis-url";
import { DatabaseModule } from "./core/database/database.module";
import { RootResolver } from "./core/graphql/root.resolver";
import { versionNeutral } from "./core/http/version-neutral";
// REST
import { SessionModule } from "./core/session/session.module";
import { TracingSdk } from "./core/tracing/tracing-sdk";
import { TracingShutdown } from "./core/tracing/tracing-shutdown";

// Without a token there are no metrics: neither the route nor the recording.
const metricsToken = resolveMetricsToken(process.env["METRICS_TOKEN"]);
// Messaging
const redisUrl = resolveRedisUrl(process.env["REDIS_URL"]);

@Module({
  imports: [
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
    // REST
    SessionModule,
    // GraphQL
    GraphqlModule.forRoot({
      autoSchemaFile: true,
      maxComplexity: 100,
    }),
    // MCP
    versionNeutral(
      McpModule.forRoot({
        server: { name: "api", version: "1.0.0" },
      }),
    ),
    // tRPC
    versionNeutral(
      TrpcModule.forRoot({
        routers: APP_ROUTER,
        maxBatchSize: 10,
        maxSubscriptions: 5,
      }),
    ),
    // Jobs
    JobsModule.forRootAsync({
      useFactory: () => ({
        backend: {
          type: "redis",
          url: resolveRedisUrl(process.env["REDIS_URL"]),
        },
        prefix: "api",
      }),
    }),
    // Messaging
    MessagingModule.forRoot({
      backend: { type: "redis", url: redisUrl },
      // One queue for each application that listens: this one is `api`.
      relay: { queues: ["api"] },
      consumer: { queue: "api" },
    }),
    // Example context
    NotesModule,
    // Example context that listens to `notes`
    ActivityModule,
    // Jobs
    NoteReportsModule,
  ],
  providers: [
    ...(TracingSdk.instance ? [TracingShutdown] : []),
    // GraphQL
    RootResolver,
  ],
})
export class AppModule {}
