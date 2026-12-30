import { Injectable, Logger, type OnApplicationShutdown } from "@nestjs/common";
import { TracingSdk } from "./tracing-sdk";

/** Sends the last traces, once the running jobs have ended. */
@Injectable()
export class TracingShutdown implements OnApplicationShutdown {
  private readonly logger = new Logger(TracingShutdown.name);

  async onApplicationShutdown(): Promise<void> {
    try {
      await TracingSdk.instance?.shutdown();
    } catch {
      this.logger.warn("The last traces could not be sent");
    }
  }
}
