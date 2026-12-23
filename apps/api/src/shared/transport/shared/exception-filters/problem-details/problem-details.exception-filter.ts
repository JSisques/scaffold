import {
  type IncomingMessage,
  type ServerResponse,
  STATUS_CODES,
} from "node:http";
import {
  ErrorStatusRegistry,
  PROBLEM_JSON_MEDIA_TYPE,
  toProblemDetails,
} from "@jsisques/ddd-kit/transport";
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";

/** The status of a Nest `HttpException` or of a body-parser 4xx error. */
function frameworkStatus(exception: unknown): number | undefined {
  if (exception instanceof HttpException) {
    return exception.getStatus();
  }
  // `expose` is how `http-errors` marks a client error whose message is safe.
  const { statusCode, expose } = (exception ?? {}) as {
    statusCode?: unknown;
    expose?: unknown;
  };
  return expose === true &&
    typeof statusCode === "number" &&
    statusCode >= 400 &&
    statusCode < 500
    ? statusCode
    : undefined;
}

/** Answers every HTTP error as RFC 9457 problem details. */
@Catch()
export class ProblemDetailsExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsExceptionFilter.name);

  constructor(private readonly registry: ErrorStatusRegistry) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    // GraphQL maps its own errors.
    if (host.getType() !== "http") {
      throw exception;
    }
    const http = host.switchToHttp();
    const request = http.getRequest<
      IncomingMessage & { originalUrl?: string }
    >();
    const response = http.getResponse<ServerResponse>();
    const problem = this.toProblem(
      exception,
      (request.originalUrl ?? request.url ?? "/").split("?")[0]!,
    );

    if (problem.status >= 500) {
      this.logger.error(
        `${request.method} ${problem.instance} failed`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }
    // A stream such as MCP's may fail after it started: it can only be ended.
    if (response.headersSent) {
      response.end();
      return;
    }
    response.statusCode = problem.status;
    response.setHeader("content-type", PROBLEM_JSON_MEDIA_TYPE);
    response.end(JSON.stringify(problem));
  }

  private toProblem(exception: unknown, instance: string) {
    const problem = toProblemDetails(exception, {
      registry: this.registry,
      instance,
    });
    const status = frameworkStatus(exception);
    if (status === undefined) {
      return problem;
    }
    const title = STATUS_CODES[status] ?? `HTTP ${status}`;
    return {
      ...problem,
      status,
      title,
      code: title.toUpperCase().replace(/[^A-Z0-9]+/g, "_"),
      // From 500 on the kit's generic detail stays, so internals do not leak.
      ...(status < 500 ? { detail: (exception as Error).message } : {}),
    };
  }
}
