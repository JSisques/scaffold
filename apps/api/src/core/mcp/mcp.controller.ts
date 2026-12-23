import type { IncomingMessage, ServerResponse } from "node:http";
import { McpToolRegistry, registerMcpTools } from "@jsisques/ddd-kit/mcp";
import { ErrorStatusRegistry } from "@jsisques/ddd-kit/transport";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  All,
  Controller,
  MethodNotAllowedException,
  Post,
  Req,
  Res,
} from "@nestjs/common";

/** Stateless streamable HTTP: a server and a transport per request. */
@Controller("mcp")
export class McpController {
  constructor(
    private readonly registry: McpToolRegistry,
    private readonly statuses: ErrorStatusRegistry,
  ) {}

  @Post()
  async handle(
    @Req() request: IncomingMessage & { body?: unknown },
    @Res() response: ServerResponse,
  ): Promise<void> {
    const server = new Server(
      { name: "api", version: "1.0.0" },
      { capabilities: { tools: {} } },
    );
    // The kit types the server from the SDK's ESM build; the app gets the CJS one.
    registerMcpTools(this.registry, server as never, this.statuses);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    response.on("close", () => void server.close());
    await server.connect(transport);
    await transport.handleRequest(request, response, request.body);
  }

  @All()
  reject(@Res({ passthrough: true }) response: ServerResponse): never {
    response.setHeader("allow", "POST");
    throw new MethodNotAllowedException();
  }
}
