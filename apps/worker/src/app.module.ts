import { CqrsModule } from "@jsisques/nestjs-kit/cqrs";
import { HealthModule } from "@jsisques/nestjs-kit/health";
import { LoggingModule } from "@jsisques/nestjs-kit/logging";
import {
  ENTITY_MANAGER_MIDDLEWARE,
  UNIT_OF_WORK_MIDDLEWARE,
} from "@jsisques/nestjs-kit/mikro-orm";
import { Module } from "@nestjs/common";
import { HeartbeatModule } from "./contexts/heartbeat/heartbeat.module";
import { NoteReportsModule } from "./contexts/note-reports/note-reports.module";
import { ClockModule } from "./core/clock/clock.module";
import { ConfigModule } from "./core/config/config.module";
import { DatabaseModule } from "./core/database/database.module";
import { QueueModule } from "./core/queue/queue.module";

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
    ClockModule,
    QueueModule,
    // Example context
    HeartbeatModule,
    // Jobs of the api
    NoteReportsModule,
  ],
})
export class AppModule {}
