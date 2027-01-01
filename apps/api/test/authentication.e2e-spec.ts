// Needs the migrations applied.
import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import { exportJWK, generateKeyPair, type JWTPayload } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { accessToken, type ISignOptions, testProvider } from "./fake-provider";
import { signedIn, startApp } from "./start-app";

// One app answers all of these calls. `core.module.ts` reads it when it is imported.
vi.hoisted(() => (process.env["RATE_LIMIT"] = "10000"));

const call = (
  app: INestApplication,
  authorization: string | undefined,
  method: "get" | "post" = "get",
) => {
  const test = request(app.getHttpServer())[method]("/probe");
  if (authorization !== undefined) test.set("authorization", authorization);
  return test;
};

describe("Authentication (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  const provider = () => testProvider();

  const sign = async (claims: JWTPayload, options?: ISignOptions) =>
    `Bearer ${await (await provider()).sign(claims, options)}`;

  const REFUSED: [string, () => Promise<string | undefined>][] = [
    ["no token", async () => undefined],
    ["a text that is not a token", async () => "Bearer garbage"],
    ["an expired token", () => sign({}, { expires: "-1m" })],
    ["a token with no expiry", () => sign({}, { expires: null })],
    ["a token with no user", () => sign({ sub: undefined })],
    ["another issuer", () => sign({}, { issuer: "https://other.example" })],
    ["another audience", () => sign({}, { audience: "other" })],
    ["another key", () => sign({}, { unknownKey: true })],
    [
      "a token with `alg: none`",
      async () => `Bearer ${(await provider()).unsigned()}`,
    ],
  ];

  it.each(REFUSED)("answers 401 to %s", async (_name, authorization) => {
    const header = await authorization();

    for (const method of ["get", "post"] as const) {
      const { status, headers } = await call(app, header, method);
      expect(status, method).toBe(401);
      expect(headers["www-authenticate"]).toContain("Bearer");
    }
  });

  it("lets the probes in without a token", async () => {
    await request(app.getHttpServer()).get("/health/live").expect(200);
    await request(app.getHttpServer()).get("/health/ready").expect(200);
  });

  it.each([
    ["a text", "probe.read"],
    ["a list", ["probe.read"]],
  ])("reads the permissions from %s", async (_name, scope) => {
    const header = await sign({ scope });

    await call(app, header).expect(200);
    await call(app, header, "post").expect(403);
  });

  it("lets a request in with the permission", async () => {
    const header = await sign({ scope: "probe.write" });

    await call(app, header, "post").expect(201);
    await call(app, header).expect(403);
  });

  it("gives the user and the tenant to the execution context", async () => {
    const seen = [];
    for (const claims of [
      { sub: "ana", tenant_id: "acme" },
      { sub: "ben", tenant_id: undefined },
    ]) {
      seen.push((await call(app, await sign(claims)).expect(200)).body);
    }

    expect(seen).toEqual([
      { userId: "ana", tenantId: "acme" },
      { userId: "ben", tenantId: null },
    ]);
  });
});

describe("Claims of the token (e2e)", () => {
  it.each([
    [
      "realm_access.roles",
      "org.id",
      {
        realm_access: { roles: ["probe.read"] },
        org: { id: "acme" },
      },
    ],
    [
      "https://app.example/roles",
      "https://app.example/tenant",
      {
        "https://app.example/roles": "other probe.read",
        "https://app.example/tenant": "acme",
      },
    ],
  ])("reads %s and %s", async (permissions, tenant, claims) => {
    vi.stubEnv("AUTH_PERMISSIONS_CLAIM", permissions);
    vi.stubEnv("AUTH_TENANT_CLAIM", tenant);
    const app = await startApp();

    // The default claim no longer counts.
    const http = await signedIn(app, {
      ...claims,
      scope: "probe.write",
    });
    const { body } = await http.get("/probe").expect(200);
    await http.post("/probe").expect(403);

    expect(body.tenantId).toBe("acme");
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await app.close();
  });

  it.each(["AUTH_ISSUER", "AUTH_AUDIENCE"])(
    "does not start without %s",
    async (name) => {
      await testProvider();
      vi.stubEnv(name, "");

      await expect(startApp()).rejects.toThrow(`Missing ${name}`);
      vi.unstubAllEnvs();
    },
  );
});

describe("Provider with several keys (e2e)", () => {
  it("answers 401 to a token that does not say its key", async () => {
    const provider = await testProvider();
    const { publicKey } = await generateKeyPair("RS256");
    provider.extraKeys.push({
      ...(await exportJWK(publicKey)),
      kid: "another",
      alg: "RS256",
    });
    const app = await startApp();
    const [, payload] = (await provider.sign()).split(".");
    const header = Buffer.from('{"alg":"RS256"}').toString("base64url");

    await request(app.getHttpServer())
      .get("/probe")
      .auth(`${header}.${payload}.AAAA`, { type: "bearer" })
      .expect(401);

    provider.extraKeys.length = 0;
    await app.close();
  });
});

describe("Provider that publishes its keys without TLS (e2e)", () => {
  it("answers 503, and asks for no key", async () => {
    const provider = await testProvider();
    const app = await startApp();
    provider.jwksUri = "http://keys.example/jwks";
    const fetched = vi.spyOn(globalThis, "fetch");

    try {
      await (await signedIn(app)).get("/probe").expect(503);
      expect(fetched.mock.calls.map(([url]) => String(url))).not.toContain(
        provider.jwksUri,
      );
    } finally {
      provider.jwksUri = undefined;
      fetched.mockRestore();
      await app.close();
    }
  });
});

describe("Provider that never answers (e2e)", () => {
  it("answers 503 in a few seconds", async () => {
    const provider = await testProvider();
    const app = await startApp();
    const http = await signedIn(app);
    provider.hangs = true;

    try {
      await http.get("/probe").timeout(9_000).expect(503);
    } finally {
      provider.hangs = false;
      await app.close();
    }
  }, 15_000);
});

describe("Provider that does not answer (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    (await testProvider()).down = false;
    vi.restoreAllMocks();
    await app.close();
  });

  // The app keeps the keys for a while: the clock says when it asks again.
  const later = (seconds: number) => {
    const now = Date.now.bind(Date);
    vi.spyOn(Date, "now").mockImplementation(() => now() + seconds * 1000);
  };

  it("starts, answers 503 and recovers when the provider is back", async () => {
    const provider = await testProvider();
    const log = vi
      .spyOn(app.get<ILogger>(LOGGER), "log")
      .mockImplementation(() => undefined);
    provider.down = true;
    const token = await accessToken();
    const header = `Bearer ${token}`;

    await call(app, header).expect(503);
    await request(app.getHttpServer()).get("/health/live").expect(200);
    expect(JSON.stringify(log.mock.calls)).not.toContain(token);

    provider.down = false;

    await call(app, header).expect(200);
    log.mockRestore();
  });

  it("keeps accepting the tokens of the keys that it has", async () => {
    const provider = await testProvider();
    const header = `Bearer ${await provider.sign({}, { expires: "1h" })}`;
    await call(app, header).expect(200);
    const log = vi
      .spyOn(app.get<ILogger>(LOGGER), "log")
      .mockImplementation(() => undefined);
    later(11 * 60);
    provider.down = true;

    try {
      await call(app, header).expect(200);
      expect(log).toHaveBeenCalledWith(
        "warn",
        "The keys of the provider were not checked",
        { error: expect.any(String) },
      );

      // It asks again soon, not in another 10 minutes.
      provider.down = false;
      await provider.rotate();
      vi.mocked(Date.now).mockRestore();
      later(11 * 60 + 31);
      await call(app, header).expect(401);
    } finally {
      provider.down = false;
      vi.restoreAllMocks();
    }
  });

  it("refuses the tokens of a key that the provider withdrew", async () => {
    const provider = await testProvider();
    const header = `Bearer ${await provider.sign({}, { expires: "1h" })}`;
    await call(app, header).expect(200);
    await provider.rotate();
    later(30 * 60);

    await call(app, header).expect(401);
    vi.restoreAllMocks();
  });

  it("asks for the new keys after the provider changes them", async () => {
    const provider = await testProvider();
    await provider.rotate();
    const header = `Bearer ${await provider.sign()}`;
    later(60 * 60);
    provider.down = true;

    const answer = await call(app, header).expect(503);
    expect(answer.body).toMatchObject({ code: "PROVIDER_UNAVAILABLE" });

    provider.down = false;

    await call(app, header).expect(200);
  });
});
