import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { ErrorStatusRegistry } from "@jsisques/ddd-kit/transport";
import { Global, Module } from "@nestjs/common";
import { COMMAND_BUS } from "../buses/command-bus.constants";
import { QUERY_BUS } from "../buses/query-bus.constants";
import { LoggingMcpToolRegistry } from "./logging-mcp-tool-registry";
import { McpController } from "./mcp.controller";

/** `POST /mcp`. Each context registers its tools in the shared registry. */
@Global()
@Module({
  controllers: [McpController],
  providers: [
    {
      provide: McpToolRegistry,
      inject: [COMMAND_BUS, QUERY_BUS, ErrorStatusRegistry],
      useFactory: (
        commandBus: ICommandBus,
        queryBus: IQueryBus,
        statuses: ErrorStatusRegistry,
      ) => new LoggingMcpToolRegistry(commandBus, queryBus, statuses),
    },
  ],
  exports: [McpToolRegistry],
})
export class McpModule {}
