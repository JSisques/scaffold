import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { BusesModule } from "./core/buses/buses.module";
import { ConfigModule } from "./core/config/config.module";
import { ContextModule } from "./core/context/context.module";
import { DatabaseModule } from "./core/database/database.module";
import { ErrorsModule } from "./core/errors/errors.module";
import { HealthModule } from "./core/health/health.module";
import { ProblemDetailsExceptionFilter } from "./shared/transport/shared/exception-filters/problem-details/problem-details.exception-filter";

@Module({
  imports: [
    ConfigModule,
    ContextModule,
    DatabaseModule,
    BusesModule,
    ErrorsModule,
    HealthModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ProblemDetailsExceptionFilter }],
})
export class AppModule {}
