import { resolvePort } from "./port";
import { resolveTrustedProxies } from "./trusted-proxies";

export interface IAppConfig {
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
  return { port, databaseUrl, trustedProxies };
}
