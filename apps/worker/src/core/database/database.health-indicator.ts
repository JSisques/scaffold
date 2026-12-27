import type {
  IHealthIndicator,
  IHealthResult,
} from "@jsisques/ddd-kit/application";
import { HealthIndicator } from "@jsisques/nestjs-kit/health";
import { MikroORM } from "@mikro-orm/core";

@HealthIndicator()
export class DatabaseHealthIndicator implements IHealthIndicator {
  readonly name = "database";

  constructor(private readonly orm: MikroORM) {}

  /** Runs a real query; a failure is reported by the health module. */
  async check(): Promise<IHealthResult> {
    await this.orm.em.getConnection().execute("select 1");
    return { status: "healthy" };
  }
}
