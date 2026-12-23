import type { IncomingMessage, ServerResponse } from "node:http";
import { runWithMessage } from "@jsisques/ddd-kit/application";
import { executionContextFromHeaders } from "@jsisques/ddd-kit/transport";
import { Injectable, type NestMiddleware } from "@nestjs/common";

@Injectable()
export class ExecutionContextMiddleware implements NestMiddleware {
  use(
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ): void {
    const { responseCorrelationId, ...context } = executionContextFromHeaders(
      request.headers,
    );
    response.setHeader("x-correlation-id", responseCorrelationId);
    void runWithMessage({ context, messageId: null }, next);
  }
}
