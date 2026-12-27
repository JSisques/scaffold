import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { Inject, Module, type OnApplicationShutdown } from "@nestjs/common";
import { Redis } from "ioredis";
import { resolveRedisUrl } from "@/core/config/redis-url";
import { JobPublisher } from "./job-publisher";
import { REDIS_CONNECTION_TOKEN } from "./redis-connection-token.constants";

/** The connection to Redis of the queues. The app starts and runs without it. */
@Module({
  providers: [
    {
      provide: REDIS_CONNECTION_TOKEN,
      inject: [LOGGER],
      useFactory: (logger: ILogger) => {
        const connection = new Redis(
          resolveRedisUrl(process.env["REDIS_URL"]),
          {
            // A request fails instead of waiting for Redis: at once when
            // there is no connection, and after this when it does not answer.
            enableOfflineQueue: false,
            commandTimeout: 2_000,
          },
        );
        connection.on("error", (error) =>
          logger.log("warn", "Redis connection error", {
            error: error.message,
          }),
        );
        return connection;
      },
    },
    JobPublisher,
  ],
  exports: [JobPublisher],
})
export class QueueModule implements OnApplicationShutdown {
  constructor(
    @Inject(REDIS_CONNECTION_TOKEN) private readonly connection: Redis,
  ) {}

  // After the server has closed, so no request is left without it.
  onApplicationShutdown(): void {
    this.connection.disconnect();
  }
}
