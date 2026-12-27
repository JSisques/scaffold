import { isIP } from "node:net";

/**
 * Resolves the proxies whose `X-Forwarded-For` the app believes from the
 * TRUST_PROXY environment value: addresses or networks separated by commas.
 * Unset or blank values trust none; anything else fails fast with a clear error.
 */
export function resolveTrustedProxies(value: string | undefined): string[] {
  if (value === undefined || value.trim() === "") {
    return [];
  }
  const proxies = value.split(",").map((proxy) => proxy.trim());
  if (!proxies.every(isAddressOrNetwork)) {
    throw new Error(
      `Invalid TRUST_PROXY: "${value}", expected IP addresses or networks separated by commas`,
    );
  }
  return proxies;
}

function isAddressOrNetwork(value: string): boolean {
  const [address = "", ...prefixes] = value.split("/");
  const version = isIP(address);
  if (version === 0 || prefixes.length > 1) {
    return false;
  }
  // Express does not read an IPv6 with a zone or an IPv4 inside.
  if (version === 6 && /[%.]/.test(address)) {
    return false;
  }
  const [prefix] = prefixes;
  if (prefix === undefined) {
    return true;
  }
  // A prefix of 0 would trust every address.
  const bits = Number(prefix);
  return (
    /^\d+$/.test(prefix) && bits >= 1 && bits <= (version === 4 ? 32 : 128)
  );
}
