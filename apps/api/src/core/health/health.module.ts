import { HealthAggregator } from "@jsisques/ddd-kit/application";
import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";

@Module({
  controllers: [HealthController],
  providers: [
    { provide: HealthAggregator, useFactory: () => new HealthAggregator([]) },
  ],
})
export class HealthModule {}
