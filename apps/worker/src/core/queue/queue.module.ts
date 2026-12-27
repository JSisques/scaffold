import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { Module } from "@nestjs/common";
import { DiscoveryModule } from "@nestjs/core";
import { Redis } from "ioredis";
import { APP_CONFIG_TOKEN } from "@/core/config/app-config-token.constants";
import type { IAppConfig } from "@/core/config/load-config";
import { QueueJobRunner } from "./queue-job.runner";
import { REDIS_CONNECTION_TOKEN } from "./redis-connection-token.constants";
import { RedisHealthIndicator } from "./redis.health-indicator";

/** The queues of the app. A context only marks its jobs with `@QueueJob`. */
@Module({
  imports: [DiscoveryModule],
  providers: [
    {
      provide: REDIS_CONNECTION_TOKEN,
      inject: [APP_CONFIG_TOKEN, LOGGER],
      useFactory: (config: IAppConfig, logger: ILogger) => {
        // One for all the queues; BullMQ asks for no limit of retries.
        const connection = new Redis(config.redisUrl, {
          maxRetriesPerRequest: null,
        });
        connection.on("error", (error) =>
          logger.log("warn", "Redis connection error", {
            error: error.message,
          }),
        );
        return connection;
      },
    },
    QueueJobRunner,
    RedisHealthIndicator,
  ],
  exports: [QueueJobRunner],
})
export class QueueModule {}
