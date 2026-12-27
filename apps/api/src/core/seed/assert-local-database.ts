const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/**
 * The example data must not reach a real database. `NODE_ENV` alone does not
 * say it: someone may have the URL of production in the terminal. The errors
 * never carry the URL: it may hold a password.
 */
export function assertLocalDatabase(
  databaseUrl: string,
  nodeEnv: string | undefined,
): void {
  if (nodeEnv === "production") {
    throw new Error(
      "The example data is only for a local database: NODE_ENV is production",
    );
  }
  if (!LOCAL_HOSTS.includes(new URL(databaseUrl).hostname)) {
    throw new Error(
      "The example data is only for a local database: DATABASE_URL points to another machine",
    );
  }
}
