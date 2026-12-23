import { toGraphQLError } from "@jsisques/ddd-kit/graphql";
import type { ErrorStatusRegistry } from "@jsisques/ddd-kit/transport";
import { Logger } from "@nestjs/common";
import type { GraphQLError, GraphQLFormattedError } from "graphql";

const logger = new Logger("GraphQL");

/**
 * Apollo's `formatError`: maps what a resolver threw with the error registry
 * and logs the cause of a 5xx. Errors raised by Apollo or graphql-js pass.
 */
export function formatGraphQLError(
  formatted: GraphQLFormattedError,
  error: unknown,
  registry: ErrorStatusRegistry,
): GraphQLFormattedError {
  const mapped: GraphQLError = toGraphQLError(error, registry);
  if (mapped === error) {
    return formatted;
  }
  if (Number(mapped.extensions["status"]) >= 500) {
    const { cause } = mapped;
    logger.error(
      "GraphQL operation failed",
      cause instanceof Error ? cause.stack : String(cause),
    );
  }
  return mapped.toJSON();
}
