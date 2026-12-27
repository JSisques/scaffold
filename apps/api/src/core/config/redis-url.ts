const REDIS_PROTOCOLS = ["redis:", "rediss:"];

/**
 * Resolves where Redis is from the REDIS_URL environment value, so the app
 * fails at startup without it. The error never has the URL: it may hold a
 * password.
 */
export function resolveRedisUrl(value: string | undefined): string {
  const url = value?.trim();
  if (!url) {
    throw new Error("Missing REDIS_URL: set it to a Redis URL");
  }
  if (!URL.canParse(url) || !REDIS_PROTOCOLS.includes(new URL(url).protocol)) {
    throw new Error("Invalid REDIS_URL: expected a redis:// or rediss:// URL");
  }
  return url;
}
