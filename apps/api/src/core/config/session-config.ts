export interface ISessionConfig {
  clientId: string;
  clientSecret: string;
  /** The `/auth/callback` of the web app, whose origin is the one allowed. */
  redirectUri: string;
  scope: string;
}

// The code and the state are added to it, so it has no query of its own.
function isRedirectUri(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, username, password } = new URL(value);
  return (
    (protocol === "https:" || protocol === "http:") &&
    !username &&
    !password &&
    !/[?#]/.test(value)
  );
}

/**
 * Validates how the app signs in at the provider for the web app, so it fails
 * at startup. The errors never have the secret.
 */
export function loadSessionConfig(
  env: Record<string, string | undefined>,
): ISessionConfig {
  const clientId = env["AUTH_CLIENT_ID"]?.trim();
  if (!clientId) {
    throw new Error(
      "Missing AUTH_CLIENT_ID: set it to the client of the web app in the provider",
    );
  }
  const clientSecret = env["AUTH_CLIENT_SECRET"]?.trim();
  if (!clientSecret) {
    throw new Error(
      "Missing AUTH_CLIENT_SECRET: set it to the secret of that client",
    );
  }
  const redirectUri = env["AUTH_REDIRECT_URI"]?.trim();
  if (!redirectUri) {
    throw new Error(
      "Missing AUTH_REDIRECT_URI: set it to the /auth/callback of the web app",
    );
  }
  if (!isRedirectUri(redirectUri)) {
    throw new Error(
      "Invalid AUTH_REDIRECT_URI: expected an http:// or https:// URL, " +
        "with no user, query or fragment",
    );
  }
  const scope = env["AUTH_SCOPE"]?.trim() || "openid offline_access";
  if (!scope.split(/\s+/).includes("openid")) {
    throw new Error("Invalid AUTH_SCOPE: expected a list with openid");
  }
  return {
    clientId,
    clientSecret,
    redirectUri: new URL(redirectUri).href,
    scope,
  };
}
