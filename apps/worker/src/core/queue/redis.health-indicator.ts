import type {
  IHealthIndicator,
  IHealthResult,
} from "@jsisques/ddd-kit/application";
import { HealthIndicator } from "@jsisques/nestjs-kit/health";
import { Inject } from "@nestjs/common";
import { Redis } from "ioredis";
import { REDIS_CONNECTION_TOKEN } from "./redis-connection-token.constants";

@HealthIndicator()
export class RedisHealthIndicator implements IHealthIndicator {
  readonly name = "redis";

  constructor(
    @Inject(REDIS_CONNECTION_TOKEN) private readonly connection: Redis,
  ) {}

  async check(): Promise<IHealthResult> {
    // Without a connection, a command waits until there is one.
    if (this.connection.status !== "ready") {
      return { status: "unhealthy" };
    }
    await this.connection.ping();
    return { status: "healthy" };
  }
}
