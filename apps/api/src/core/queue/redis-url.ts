const PROTOCOLS = ["redis:", "rediss:"];

/**
 * Validates `REDIS_URL`, so that the app fails at startup. The error never
 * carries the URL: it may hold a password.
 */
export function resolveRedisUrl(value: string | undefined): string {
  const url = value?.trim();
  if (!url) {
    throw new Error("Missing REDIS_URL: set it to a Redis URL");
  }
  if (!URL.canParse(url) || !PROTOCOLS.includes(new URL(url).protocol)) {
    throw new Error("Invalid REDIS_URL: expected a redis:// or rediss:// URL");
  }
  return url;
}
