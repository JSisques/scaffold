import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { NotesModule } from "./contexts/notes/notes.module";
import { BusesModule } from "./core/buses/buses.module";
import { ClockModule } from "./core/clock/clock.module";
import { ConfigModule } from "./core/config/config.module";
import { ContextModule } from "./core/context/context.module";
import { DatabaseModule } from "./core/database/database.module";
import { ErrorsModule } from "./core/errors/errors.module";
import { GraphqlModule } from "./core/graphql/graphql.module";
import { HealthModule } from "./core/health/health.module";
import { McpModule } from "./core/mcp/mcp.module";
import { ProblemDetailsExceptionFilter } from "./shared/transport/shared/exception-filters/problem-details/problem-details.exception-filter";

@Module({
  imports: [
    ConfigModule,
    ContextModule,
    DatabaseModule,
    BusesModule,
    ErrorsModule,
    HealthModule,
    ClockModule,
    // GraphQL
    GraphqlModule,
    // MCP
    McpModule,
    // Example context
    NotesModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ProblemDetailsExceptionFilter }],
})
export class AppModule {}
