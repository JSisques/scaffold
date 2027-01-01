import { resolveGrpcReflection } from "./grpc-reflection";
import { resolvePort } from "./port";
import { resolveTrustedProxies } from "./trusted-proxies";

// setup:if grpc
const DEFAULT_GRPC_PORT = 50051;
// setup:end

export interface IAppConfig {
  // setup:if grpc
  grpcPort: number;
  grpcReflection: boolean;
  // setup:end
  port: number;
  databaseUrl: string;
  trustedProxies: string[];
}

const DATABASE_PROTOCOLS = ["postgres:", "postgresql:"];

/**
 * Validates the environment the app needs, so it fails at startup. The error
 * never carries the URL: it may hold a password.
 */
export function loadConfig(
  env: Record<string, string | undefined>,
): IAppConfig {
  const port = resolvePort(env["PORT"]);
  // setup:if grpc
  const grpcPort = resolvePort(
    env["GRPC_PORT"],
    "GRPC_PORT",
    DEFAULT_GRPC_PORT,
  );
  if (grpcPort === port) {
    throw new Error(`GRPC_PORT and PORT must differ: both are ${port}`);
  }
  const grpcReflection = resolveGrpcReflection(env["GRPC_REFLECTION"]);
  // setup:end
  const trustedProxies = resolveTrustedProxies(env["TRUST_PROXY"]);
  const databaseUrl = env["DATABASE_URL"]?.trim();
  if (!databaseUrl) {
    throw new Error("Missing DATABASE_URL: set it to a PostgreSQL URL");
  }
  if (
    !URL.canParse(databaseUrl) ||
    !DATABASE_PROTOCOLS.includes(new URL(databaseUrl).protocol)
  ) {
    throw new Error(
      "Invalid DATABASE_URL: expected a postgres:// or postgresql:// URL",
    );
  }
  return {
    // setup:if grpc
    grpcPort,
    grpcReflection,
    // setup:end
    port,
    databaseUrl,
    trustedProxies,
  };
}
