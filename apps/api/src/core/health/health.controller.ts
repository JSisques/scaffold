import type { ServerResponse } from "node:http";
import { HealthAggregator } from "@jsisques/ddd-kit/application";
import {
  toLivenessResponse,
  toReadinessResponse,
} from "@jsisques/ddd-kit/transport";
import { Controller, Get, Logger, Res } from "@nestjs/common";

@Controller("health")
export class HealthController {
  private readonly logger = new Logger(HealthController.name);
  // No indicators on purpose: a database outage must not restart the process.
  private readonly liveness = new HealthAggregator([]);

  constructor(private readonly readiness: HealthAggregator) {}

  @Get("live")
  async live(@Res({ passthrough: true }) response: ServerResponse) {
    const { status, body } = toLivenessResponse(await this.liveness.check());
    response.statusCode = status;
    return body;
  }

  @Get("ready")
  async ready(@Res({ passthrough: true }) response: ServerResponse) {
    const report = await this.readiness.check();
    for (const [name, error] of Object.entries(report.errors ?? {})) {
      this.logger.error(
        `Health check "${name}" failed`,
        error instanceof Error ? error.stack : String(error),
      );
    }
    const { status, body } = toReadinessResponse(report);
    response.statusCode = status;
    return body;
  }
}
