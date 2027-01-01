// A local OpenID Connect provider, so the tests need no real one.
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import {
  exportJWK,
  generateKeyPair,
  type JWTPayload,
  SignJWT,
  UnsecuredJWT,
} from "jose";

export const AUDIENCE = "scaffold-api";
export const CLIENT_ID = "scaffold-web";
// With the characters that HTTP Basic has to encode.
export const CLIENT_SECRET = "s3cret:+ /%";
export const REDIRECT_URI = "http://localhost:5173/auth/callback";

/** Every permission of the app, for the user of a tenant. */
const DEFAULT_CLAIMS: JWTPayload = {
  sub: "user-1",
  tenant_id: "tenant-1",
  scope: "probe.read probe.write notes.read notes.write note-reports.write",
};

export interface ISignOptions {
  issuer?: string;
  audience?: string;
  /** A time as `jose` reads it, or none to leave `exp` out. */
  expires?: string | null;
  /** Signs with a key that the provider does not publish. */
  unknownKey?: boolean;
}

interface IAuthorization {
  nonce: string;
  challenge: string;
}

async function newKey() {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const kid = randomUUID();
  return {
    kid,
    privateKey,
    jwk: { ...(await exportJWK(publicKey)), kid, alg: "RS256" },
  };
}

const read = async (request: IncomingMessage) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  return new URLSearchParams(body);
};

function isClient({ headers }: IncomingMessage): boolean {
  const [scheme, value] = (headers.authorization ?? "").split(" ");
  const [id, secret] = Buffer.from(value ?? "", "base64")
    .toString()
    .split(":")
    .map((part) => decodeURIComponent(part.replaceAll("+", " ")));
  return scheme === "Basic" && id === CLIENT_ID && secret === CLIENT_SECRET;
}

export async function startFakeProvider() {
  let key = await newKey();
  const stranger = await newKey();
  const codes = new Map<string, IAuthorization>();
  const refreshTokens = new Set<string>();
  let issuer = "";

  const provider = {
    issuer: "",
    /** It answers 503 to everything. */
    down: false,
    /** It takes the requests and never answers. */
    hangs: false,
    failRevocation: false,
    /** Without them, a sign in gives only the access token. */
    givesRefreshTokens: true,
    /** It gives a new refresh token on each refresh, and ends the old one. */
    rotates: true,
    refreshTokens,
    /** Public keys that it publishes besides its own. */
    extraKeys: [] as object[],
    /** Where it says that its keys are, if not in the usual place. */
    jwksUri: undefined as string | undefined,
    /** The paths that were asked for. */
    requests: [] as string[],

    async sign(claims: JWTPayload = {}, options: ISignOptions = {}) {
      const {
        issuer: from = issuer,
        audience = AUDIENCE,
        expires = "5m",
      } = options;
      const signer = options.unknownKey ? stranger : key;
      const jwt = new SignJWT({ ...DEFAULT_CLAIMS, ...claims })
        .setProtectedHeader({ alg: "RS256", kid: signer.kid })
        .setIssuer(from)
        .setAudience(audience)
        .setIssuedAt();
      if (expires !== null) jwt.setExpirationTime(expires);
      return jwt.sign(signer.privateKey);
    },

    /** A token with `alg: none`. */
    unsigned() {
      return new UnsecuredJWT(DEFAULT_CLAIMS)
        .setIssuer(issuer)
        .setAudience(AUDIENCE)
        .setExpirationTime("5m")
        .encode();
    },

    async rotate() {
      key = await newKey();
    },

    /** What the user does at the provider: gives the code of a sign in. */
    authorize(url: string): string {
      const query = new URL(url).searchParams;
      const code = randomUUID();
      codes.set(code, {
        nonce: query.get("nonce")!,
        challenge: query.get("code_challenge")!,
      });
      return code;
    },

    async close() {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    },
  };

  const tokens = async (refreshToken: string, nonce?: string) => ({
    token_type: "Bearer",
    expires_in: 300,
    access_token: await provider.sign(),
    refresh_token: refreshToken,
    ...(nonce && {
      id_token: await provider.sign({ nonce }, { audience: CLIENT_ID }),
    }),
  });

  const grant = async (
    form: URLSearchParams,
  ): Promise<[number, object | undefined]> => {
    if (form.get("grant_type") === "refresh_token") {
      const token = form.get("refresh_token")!;
      if (!refreshTokens.has(token)) return [400, { error: "invalid_grant" }];
      if (!provider.rotates) {
        return [200, { ...(await tokens(token)), refresh_token: undefined }];
      }
      refreshTokens.delete(token);
      const next = randomUUID();
      refreshTokens.add(next);
      return [200, await tokens(next)];
    }
    const authorization = codes.get(form.get("code") ?? "");
    codes.delete(form.get("code") ?? "");
    const challenge = createHash("sha256")
      .update(form.get("code_verifier") ?? "")
      .digest("base64url");
    if (
      authorization?.challenge !== challenge ||
      form.get("redirect_uri") !== REDIRECT_URI
    ) {
      return [400, { error: "invalid_grant" }];
    }
    const refreshToken = randomUUID();
    refreshTokens.add(refreshToken);
    return [
      200,
      {
        ...(await tokens(refreshToken, authorization.nonce)),
        ...(!provider.givesRefreshTokens && { refresh_token: undefined }),
      },
    ];
  };

  const answer = async (
    request: IncomingMessage,
  ): Promise<[number, object | undefined]> => {
    const path = new URL(request.url!, issuer).pathname;
    provider.requests.push(path);
    if (provider.down) return [503, undefined];
    if (path === "/.well-known/openid-configuration") {
      return [
        200,
        {
          issuer,
          authorization_endpoint: `${issuer}/authorize`,
          token_endpoint: `${issuer}/token`,
          revocation_endpoint: `${issuer}/revoke`,
          jwks_uri: provider.jwksUri ?? `${issuer}/jwks`,
          response_types_supported: ["code"],
          subject_types_supported: ["public"],
          id_token_signing_alg_values_supported: ["RS256"],
          // As Keycloak.
          authorization_response_iss_parameter_supported: true,
        },
      ];
    }
    if (path === "/jwks")
      return [200, { keys: [key.jwk, ...provider.extraKeys] }];
    const form = await read(request);
    if (!isClient(request)) return [401, { error: "invalid_client" }];
    if (path === "/token") return grant(form);
    if (path === "/revoke") {
      if (provider.failRevocation) return [500, undefined];
      refreshTokens.delete(form.get("token")!);
      return [200, undefined];
    }
    return [404, undefined];
  };

  const server = createServer((request, response) => {
    if (provider.hangs) return;
    void answer(request).then(([status, body]) => {
      response
        .writeHead(status, { "content-type": "application/json" })
        .end(body && JSON.stringify(body));
    });
  });
  await once(server.listen(0, "127.0.0.1"), "listening");
  server.unref();
  issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  provider.issuer = issuer;
  return provider;
}

let shared: ReturnType<typeof startFakeProvider> | undefined;

/**
 * The provider of the apps of a spec file. The first call also points the
 * environment to it, so that the app can start.
 */
export function testProvider() {
  shared ??= startFakeProvider().then((provider) => {
    process.env["AUTH_ISSUER"] = provider.issuer;
    return provider;
  });
  return shared;
}

/** A token of the provider of the tests: every permission, unless `claims` say. */
export const accessToken = async (claims?: JWTPayload) =>
  (await testProvider()).sign(claims);
