import { CqrsModule } from "@jsisques/nestjs-kit/cqrs";
import { HealthModule } from "@jsisques/nestjs-kit/health";
import { JobsHealthIndicator, JobsModule } from "@jsisques/nestjs-kit/jobs";
import { LoggingModule } from "@jsisques/nestjs-kit/logging";
import {
  ENTITY_MANAGER_MIDDLEWARE,
  UNIT_OF_WORK_MIDDLEWARE,
} from "@jsisques/nestjs-kit/mikro-orm";
import { TracingModule } from "@jsisques/nestjs-kit/tracing";
import { Module } from "@nestjs/common";
import { HeartbeatModule } from "./contexts/heartbeat/heartbeat.module";
import { NoteReportsModule } from "./contexts/note-reports/note-reports.module";
import { ClockModule } from "./core/clock/clock.module";
import { APP_CONFIG_TOKEN } from "./core/config/app-config-token.constants";
import { ConfigModule } from "./core/config/config.module";
import type { IAppConfig } from "./core/config/load-config";
import { DatabaseModule } from "./core/database/database.module";
import { TracingSdk } from "./core/tracing/tracing-sdk";
import { TracingShutdown } from "./core/tracing/tracing-shutdown";
import { WORKER_NAME } from "./core/worker/worker-name.constants";

@Module({
  imports: [
    ConfigModule,
    LoggingModule.forRoot(),
    DatabaseModule,
    CqrsModule.forRoot({
      commandMiddlewares: [UNIT_OF_WORK_MIDDLEWARE],
      queryMiddlewares: [ENTITY_MANAGER_MIDDLEWARE],
      eventMiddlewares: [ENTITY_MANAGER_MIDDLEWARE],
    }),
    // The only HTTP routes of the worker.
    HealthModule.forRoot(),
    ...(TracingSdk.instance ? [TracingModule] : []),
    ClockModule,
    JobsModule.forRootAsync({
      inject: [APP_CONFIG_TOKEN],
      useFactory: ({ redisUrl }: IAppConfig) => ({
        backend: { type: "redis", url: redisUrl },
        prefix: WORKER_NAME,
      }),
    }),
    // Example context
    HeartbeatModule,
    // Jobs of the api
    NoteReportsModule,
  ],
  providers: [
    // Readiness fails without Redis.
    JobsHealthIndicator,
    ...(TracingSdk.instance ? [TracingShutdown] : []),
  ],
})
export class AppModule {}
