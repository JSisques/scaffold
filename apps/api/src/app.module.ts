import { ContextModule } from "@jsisques/nestjs-kit/context";
import { CqrsModule } from "@jsisques/nestjs-kit/cqrs";
import { GraphqlModule } from "@jsisques/nestjs-kit/graphql";
import { HealthModule } from "@jsisques/nestjs-kit/health";
import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { LoggingModule } from "@jsisques/nestjs-kit/logging";
import { McpModule } from "@jsisques/nestjs-kit/mcp";
import {
  ENTITY_MANAGER_MIDDLEWARE,
  UNIT_OF_WORK_MIDDLEWARE,
} from "@jsisques/nestjs-kit/mikro-orm";
import { RateLimitModule } from "@jsisques/nestjs-kit/rate-limit";
import { TrpcModule } from "@jsisques/nestjs-kit/trpc";
import { Module } from "@nestjs/common";
import { APP_ROUTER } from "./app-router.constants";
import { NotesModule } from "./contexts/notes/notes.module";
import { ClockModule } from "./core/clock/clock.module";
import { ConfigModule } from "./core/config/config.module";
import { resolveRateLimit } from "./core/config/rate-limit";
import { DatabaseModule } from "./core/database/database.module";
import { RootResolver } from "./core/graphql/root.resolver";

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
    HealthModule.forRoot(),
    // One count for each client over every transport, in memory.
    RateLimitModule.forRoot({
      limit: resolveRateLimit(process.env["RATE_LIMIT"]),
      windowMs: 60_000,
    }),
    ClockModule,
    // GraphQL
    GraphqlModule.forRoot({
      autoSchemaFile: true,
      maxComplexity: 100,
      // Otherwise it closes the server before the subscriptions of tRPC end,
      // and waits 10 seconds for them.
      stopOnApplicationShutdown: true,
    }),
    // MCP
    McpModule.forRoot({
      server: { name: "api", version: "1.0.0" },
      // Anyone may call the tools until authentication exists (#37).
      allowAnonymous: true,
    }),
    // tRPC
    TrpcModule.forRoot({
      routers: APP_ROUTER,
      maxBatchSize: 10,
      maxSubscriptions: 5,
      // Anyone may call the procedures until authentication exists (#37).
      allowAnonymous: true,
    }),
    // Example context
    NotesModule,
  ],
  providers: [
    // GraphQL
    RootResolver,
  ],
})
export class AppModule {}
