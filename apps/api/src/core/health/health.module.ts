import { HealthAggregator } from "@jsisques/ddd-kit/application";
import { Module } from "@nestjs/common";
import { DatabaseHealthIndicator } from "../database/database.health-indicator";
import { DatabaseModule } from "../database/database.module";
import { HealthController } from "./health.controller";

@Module({
  imports: [DatabaseModule],
  controllers: [HealthController],
  providers: [
    {
      provide: HealthAggregator,
      inject: [DatabaseHealthIndicator],
      useFactory: (database: DatabaseHealthIndicator) =>
        new HealthAggregator([database]),
    },
  ],
})
export class HealthModule {}
