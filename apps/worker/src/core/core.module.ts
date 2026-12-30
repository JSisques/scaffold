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
import { ClockModule } from "./clock/clock.module";
import { APP_CONFIG_TOKEN } from "./config/app-config-token.constants";
import { ConfigModule } from "./config/config.module";
import type { IAppConfig } from "./config/load-config";
import { DatabaseModule } from "./database/database.module";
import { TracingSdk } from "./tracing/tracing-sdk";
import { TracingShutdown } from "./tracing/tracing-shutdown";
import { WORKER_NAME } from "./worker/worker-name.constants";

const CORE_MODULES = [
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
];

const CORE_PROVIDERS = [
  // Readiness fails without Redis.
  JobsHealthIndicator,
  ...(TracingSdk.instance ? [TracingShutdown] : []),
];

/** The technical setup of the app, with no business rules. */
@Module({
  imports: [...CORE_MODULES],
  providers: [...CORE_PROVIDERS],
})
export class CoreModule {}
