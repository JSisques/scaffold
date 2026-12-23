import type { IExecutionContext } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import {
  type ErrorStatusRegistry,
  toProblemDetails,
} from "@jsisques/ddd-kit/transport";
import { Logger } from "@nestjs/common";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";

/**
 * The kit's registry, which also logs the cause of a 5xx: the MCP bridge
 * answers with a generic message and keeps the error to itself.
 */
export class LoggingMcpToolRegistry extends McpToolRegistry {
  private readonly logger = new Logger("MCP");

  constructor(
    commandBus: ICommandBus,
    queryBus: IQueryBus,
    private readonly statuses: ErrorStatusRegistry,
  ) {
    super(commandBus, queryBus);
  }

  override async dispatch(
    name: string,
    input: unknown,
    context?: IExecutionContext,
  ): Promise<string> {
    try {
      return await super.dispatch(name, input, context);
    } catch (error) {
      const { status } = toProblemDetails(error, { registry: this.statuses });
      if (status >= 500) {
        this.logger.error(
          `Tool "${name}" failed`,
          error instanceof Error ? error.stack : String(error),
        );
      }
      throw error;
    }
  }
}
