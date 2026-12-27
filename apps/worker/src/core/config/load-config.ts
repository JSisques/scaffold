import { resolvePort } from "./port";

export interface IAppConfig {
  port: number;
  databaseUrl: string;
  redisUrl: string;
}

/**
 * Validates the environment the app needs, so it fails at startup. The error
 * never carries a URL: it may hold a password.
 */
export function loadConfig(
  env: Record<string, string | undefined>,
): IAppConfig {
  return {
    port: resolvePort(env["WORKER_PORT"]),
    databaseUrl: resolveUrl(env, "DATABASE_URL", "PostgreSQL", [
      "postgres",
      "postgresql",
    ]),
    redisUrl: resolveUrl(env, "REDIS_URL", "Redis", ["redis", "rediss"]),
  };
}

function resolveUrl(
  env: Record<string, string | undefined>,
  name: string,
  service: string,
  schemes: string[],
): string {
  const url = env[name]?.trim();
  if (!url) {
    throw new Error(`Missing ${name}: set it to a ${service} URL`);
  }
  if (
    !URL.canParse(url) ||
    !schemes.includes(new URL(url).protocol.slice(0, -1))
  ) {
    const expected = schemes.map((scheme) => `${scheme}://`).join(" or ");
    throw new Error(`Invalid ${name}: expected a ${expected} URL`);
  }
  return url;
}
