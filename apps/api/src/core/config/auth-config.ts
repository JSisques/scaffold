export interface IAuthConfig {
  /** As the provider writes it in the `iss` of its tokens. */
  issuer: string;
  audience: string;
  permissionsClaim: string;
  tenantClaim: string;
}

const LOOPBACK = /^(localhost|\[::1\]|127\.\d+\.\d+\.\d+)$/;

/** Without TLS, anyone on the way could give the app keys of their own. */
export function isProtected(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return (
    protocol === "https:" || (protocol === "http:" && LOOPBACK.test(hostname))
  );
}

function isIssuer(value: string): boolean {
  if (!isProtected(value)) return false;
  const { username, password } = new URL(value);
  return !username && !password && !/[?#]/.test(value);
}

/**
 * Validates which provider the app trusts, so it fails at startup. Apart from
 * `loadConfig`: the migrations need no provider.
 */
export function loadAuthConfig(
  env: Record<string, string | undefined>,
): IAuthConfig {
  const issuer = env["AUTH_ISSUER"]?.trim();
  if (!issuer) {
    throw new Error(
      "Missing AUTH_ISSUER: set it to the URL of the OpenID Connect provider",
    );
  }
  if (!isIssuer(issuer)) {
    throw new Error(
      "Invalid AUTH_ISSUER: expected an https:// URL, or http:// for a " +
        "loopback host, with no user, query or fragment",
    );
  }
  const audience = env["AUTH_AUDIENCE"]?.trim();
  if (!audience) {
    throw new Error(
      "Missing AUTH_AUDIENCE: set it to the audience of the tokens of this api",
    );
  }
  return {
    issuer,
    audience,
    permissionsClaim: env["AUTH_PERMISSIONS_CLAIM"]?.trim() || "scope",
    tenantClaim: env["AUTH_TENANT_CLAIM"]?.trim() || "tenant_id",
  };
}
