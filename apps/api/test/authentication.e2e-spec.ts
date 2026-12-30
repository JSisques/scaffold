// Needs the migrations applied.
import {
  currentExecutionContext,
  type ILogger,
} from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import { exportJWK, generateKeyPair, type JWTPayload } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  type INoteReportQueuePort,
  NOTE_REPORT_QUEUE_PORT_TOKEN,
} from "../src/contexts/note-reports/application/ports/note-report-queue/note-report-queue.port";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteReadMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { accessToken, type ISignOptions, testProvider } from "./fake-provider";
import { signedIn, startApp } from "./start-app";

const run = `auth-${Date.now()}`;

// One app answers all of these calls. `core.module.ts` reads it when it is imported.
vi.hoisted(() => (process.env["RATE_LIMIT"] = "10000"));

interface IAnswer {
  status: number;
  /** The `status` of the error, which over GraphQL and MCP comes in a 200. */
  error?: number;
}

type Call = (
  app: INestApplication,
  authorization: string | undefined,
  title: string,
) => Promise<IAnswer>;

const send = (
  app: INestApplication,
  method: "get" | "post" | "patch" | "delete",
  url: string,
  authorization: string | undefined,
  body?: object,
) => {
  const test = request(app.getHttpServer())[method](url);
  if (authorization !== undefined) test.set("authorization", authorization);
  test.set("accept", "application/json, text/event-stream");
  return body ? test.send(body) : test;
};

const graphql =
  (query: (title: string) => string): Call =>
  async (app, authorization, title) => {
    const { status, body } = await send(
      app,
      "post",
      "/graphql",
      authorization,
      {
        query: query(title),
      },
    );
    return { status, error: body.errors?.[0]?.extensions?.status };
  };

const mcp =
  (name: string, args: (title: string) => object): Call =>
  async (app, authorization, title) => {
    const { status, body } = await send(app, "post", "/mcp", authorization, {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args(title) },
    });
    const result = body.result;
    return {
      status,
      error: result?.isError
        ? JSON.parse(result.content[0].text).status
        : undefined,
    };
  };

const rest =
  (
    method: "get" | "post" | "patch" | "delete",
    url: string,
    body?: (title: string) => object,
  ): Call =>
  async (app, authorization, title) => {
    const { status } = await send(
      app,
      method,
      url,
      authorization,
      body?.(title),
    );
    return { status };
  };

const note = (title: string) => ({ title, content: "" });

let targets = 0;
/**
 * Calls an update or a delete on a new note. A refused one leaves the note as it
 * was: the title of the update is not there, and the note still is.
 */
const onNote =
  (call: (id: string) => Call): Call =>
  async (app, authorization, title) => {
    const user = await signedIn(app);
    const target = `${run}-target-${targets++}`;
    const { body } = await user.post("/v1/notes").send(note(target));
    const answer = await call(body.id)(app, authorization, title);
    if (statusOf(answer) >= 300) {
      const found = await user.get(`/v1/notes?filter[title][eq]=${target}`);
      expect(found.body.total).toBe(1);
    }
    return answer;
  };

const mutation = (name: string, input: string) =>
  graphql(() => `mutation { ${name}(input: ${input}) { id } }`);

const READS: [string, Call][] = [
  ["REST list", rest("get", "/v1/notes")],
  ["GraphQL query", graphql(() => "{ notes { total } }")],
  ["MCP find", mcp("note-find-by-criteria", () => ({}))],
  ["tRPC query", rest("get", "/trpc/notes.findByCriteria?input=%7B%7D")],
];

const WRITES: [string, Call][] = [
  ["REST create", rest("post", "/v1/notes", note)],
  [
    "GraphQL mutation",
    graphql(
      (title) =>
        `mutation { createNote(input: { title: "${title}", content: "" }) { id } }`,
    ),
  ],
  ["MCP create", mcp("note-create", note)],
  ["tRPC mutation", rest("post", "/trpc/notes.create", note)],
  [
    "REST update",
    onNote((id) => rest("patch", `/v1/notes/${id}`, (title) => ({ title }))),
  ],
  ["REST delete", onNote((id) => rest("delete", `/v1/notes/${id}`))],
  [
    "GraphQL update",
    onNote((id) =>
      graphql(
        (title) =>
          `mutation { updateNote(input: { id: "${id}", title: "${title}" }) { id } }`,
      ),
    ),
  ],
  ["GraphQL delete", onNote((id) => mutation("deleteNote", `{ id: "${id}" }`))],
  [
    "MCP update",
    onNote((id) => mcp("note-update", (title) => ({ id, title }))),
  ],
  ["MCP delete", onNote((id) => mcp("note-delete", () => ({ id })))],
  [
    "tRPC update",
    onNote((id) =>
      rest("post", "/trpc/notes.update", (title) => ({ id, title })),
    ),
  ],
  [
    "tRPC delete",
    onNote((id) => rest("post", "/trpc/notes.delete", () => ({ id }))),
  ],
];

// A subscription that is let in stays open: only the refused ones are called.
const SUBSCRIPTION: Call = async (app, authorization) => {
  const headers = authorization ? { authorization } : undefined;
  const url = (await app.getUrl()).replace("[::1]", "localhost");
  const response = await fetch(`${url}/trpc/notes.created`, {
    ...(headers && { headers }),
  });
  const text = await response.text();
  const status = /"httpStatus":(\d+)/.exec(text)?.[1];
  return {
    status: response.status,
    error: status ? Number(status) : undefined,
  };
};

const REPORT: [string, Call] = [
  "REST report",
  rest("post", "/v1/notes/reports"),
];

const statusOf = ({ status, error }: IAnswer) => error ?? status;

describe("Authentication (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  const count = async (title: string) => {
    const { body } = await (
      await signedIn(app)
    ).get(`/v1/notes?filter[title][eq]=${title}`);
    return body.total as number;
  };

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

  it.each(REFUSED)(
    "answers 401 on every transport to %s, and runs nothing",
    async (name, authorization) => {
      const header = await authorization();
      const title = `${run}-401-${name.replaceAll(/\W/g, "-")}`;

      for (const [transport, call] of [
        ...READS,
        ...WRITES,
        REPORT,
        ["tRPC subscription", SUBSCRIPTION] as const,
      ]) {
        const answer = await call(app, header, title);
        expect(statusOf(answer), transport).toBe(401);
      }
      expect(await count(title)).toBe(0);
    },
  );

  it("challenges a request without a token over REST and MCP", async () => {
    const unsigned = [
      await request(app.getHttpServer()).get("/v1/notes"),
      await request(app.getHttpServer()).post("/mcp").send({}),
    ];

    for (const { status, headers } of unsigned) {
      expect(status).toBe(401);
      expect(headers["www-authenticate"]).toContain("Bearer");
    }
  });

  it("lets the probes in without a token", async () => {
    await request(app.getHttpServer()).get("/health/live").expect(200);
    await request(app.getHttpServer()).get("/health/ready").expect(200);
  });

  // MCP refuses the call in the result of the tool.
  it.each([...WRITES, REPORT])(
    "refuses %s without the permission, and runs nothing",
    async (name, call) => {
      const enqueue = vi.spyOn(
        app.get<INoteReportQueuePort>(NOTE_REPORT_QUEUE_PORT_TOKEN, {
          strict: false,
        }),
        "enqueue",
      );
      const title = `${run}-403-${name.replaceAll(/\W/g, "-")}`;
      const header = await sign({ scope: "notes.read" });

      expect(statusOf(await call(app, header, title))).toBe(403);
      expect(await count(title)).toBe(0);
      expect(enqueue).not.toHaveBeenCalled();
      enqueue.mockRestore();
    },
  );

  it.each([...READS, ["tRPC subscription", SUBSCRIPTION] as const])(
    "refuses %s without the permission",
    async (_name, call) => {
      const header = await sign({ scope: "notes.write" });

      expect(statusOf(await call(app, header, run))).toBe(403);
    },
  );

  it("answers 403 over tRPC before it looks at the input", async () => {
    const header = await sign({ scope: "" });

    await send(app, "post", "/trpc/notes.create", header, { title: 1 }).expect(
      403,
    );
  });

  it.each([...READS, ...WRITES])(
    "lets %s in with the permission",
    async (name, call) => {
      const title = `${run}-ok-${name.replaceAll(/\W/g, "-")}`;
      const header = await sign({ scope: "notes.read notes.write" });

      const answer = await call(app, header, title);

      expect(answer.error).toBeUndefined();
      expect(answer.status).toBeLessThan(300);
    },
  );

  it.each(READS)(
    "gives the user and the tenant to the handler of %s",
    async (_name, call) => {
      const repository = app.get<NoteReadMikroOrmRepository>(
        NOTE_READ_REPOSITORY_TOKEN,
        { strict: false },
      );
      const findByCriteria = repository.findByCriteria.bind(repository);
      const seen: unknown[] = [];
      const spy = vi
        .spyOn(repository, "findByCriteria")
        .mockImplementation((criteria) => {
          const { userId, tenantId } = currentExecutionContext()!;
          seen.push({ userId, tenantId });
          return findByCriteria(criteria);
        });

      await call(app, await sign({ sub: "ana", tenant_id: "acme" }), run);
      await call(app, await sign({ sub: "ben", tenant_id: undefined }), run);
      spy.mockRestore();

      expect(seen).toEqual([
        { userId: "ana", tenantId: "acme" },
        { userId: "ben", tenantId: null },
      ]);
    },
  );

  it("does not mix the permissions of concurrent requests", async () => {
    const reader = await sign({ sub: "reader", scope: "notes.read" });
    const writer = await sign({ sub: "writer", scope: "notes.write" });
    const calls = Array.from({ length: 3 }, (_, round) =>
      [reader, writer].flatMap((header) => [
        ...READS.map(async ([name, call]) => ({
          name,
          status: statusOf(await call(app, header, run)),
          allowed: header === reader,
        })),
        ...WRITES.map(async ([name, call]) => ({
          name,
          status: statusOf(await call(app, header, `${run}-mix-${round}`)),
          allowed: header === writer,
        })),
      ]),
    ).flat();

    for (const { name, status, allowed } of await Promise.all(calls)) {
      expect([name, status < 300]).toEqual([name, allowed]);
    }
  });

  it("reads the permissions from a list", async () => {
    const http = await signedIn(app, { scope: ["notes.read"] });

    await http.get("/v1/notes").expect(200);
    await http.post("/v1/notes").send(note(run)).expect(403);
  });
});

describe("Claims of the token (e2e)", () => {
  it.each([
    [
      "realm_access.roles",
      "org.id",
      {
        realm_access: { roles: ["notes.read"] },
        org: { id: "acme" },
      },
    ],
    [
      "https://app.example/roles",
      "https://app.example/tenant",
      {
        "https://app.example/roles": "other notes.read",
        "https://app.example/tenant": "acme",
      },
    ],
  ])("reads %s and %s", async (permissions, tenant, claims) => {
    vi.stubEnv("AUTH_PERMISSIONS_CLAIM", permissions);
    vi.stubEnv("AUTH_TENANT_CLAIM", tenant);
    const app = await startApp();
    const repository = app.get<NoteReadMikroOrmRepository>(
      NOTE_READ_REPOSITORY_TOKEN,
      { strict: false },
    );
    let tenantId: string | null | undefined;
    vi.spyOn(repository, "findByCriteria").mockImplementation(async () => {
      tenantId = currentExecutionContext()?.tenantId;
      return { items: [], total: 0, page: 1, pageSize: 20 } as never;
    });

    // The default claim no longer counts.
    const http = await signedIn(app, {
      ...claims,
      scope: "notes.write",
    });
    await http.get("/v1/notes").expect(200);
    await http.post("/v1/notes").send(note(run)).expect(403);

    expect(tenantId).toBe("acme");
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
      .get("/v1/notes")
      .auth(`${header}.${payload}.AAAA`, { type: "bearer" })
      .expect(401);

    provider.extraKeys.length = 0;
    await app.close();
  });
});

describe("Subscription with a token that expires (e2e)", () => {
  it("ends with a 401 when the token expires", async () => {
    const app = await startApp();
    // `exp` may have decimals.
    const token = await (
      await testProvider()
    ).sign({ exp: Date.now() / 1000 + 2.0001 }, { expires: null });
    const opened = performance.now();

    // It resolves when the server ends the subscription.
    const answer = await SUBSCRIPTION(app, `Bearer ${token}`, run);

    expect(statusOf(answer)).toBe(401);
    expect(performance.now() - opened).toBeGreaterThan(1_000);
    await app.close();
  }, 10_000);
});

describe("Provider that publishes its keys without TLS (e2e)", () => {
  it("answers 503, and asks for no key", async () => {
    const provider = await testProvider();
    const app = await startApp();
    provider.jwksUri = "http://keys.example/jwks";
    const fetched = vi.spyOn(globalThis, "fetch");

    try {
      await (await signedIn(app)).get("/v1/notes").expect(503);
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
      await http.get("/v1/notes").timeout(9_000).expect(503);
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

    for (const [name, call] of [
      ...READS,
      ["tRPC subscription", SUBSCRIPTION] as const,
    ]) {
      expect(statusOf(await call(app, header, run)), name).toBe(503);
    }
    await request(app.getHttpServer()).get("/health/live").expect(200);
    expect(JSON.stringify(log.mock.calls)).not.toContain(token);

    provider.down = false;

    await send(app, "get", "/v1/notes", header).expect(200);
    log.mockRestore();
  });

  it("keeps accepting the tokens of the keys that it has", async () => {
    const provider = await testProvider();
    const header = `Bearer ${await provider.sign({}, { expires: "1h" })}`;
    await send(app, "get", "/v1/notes", header).expect(200);
    const log = vi
      .spyOn(app.get<ILogger>(LOGGER), "log")
      .mockImplementation(() => undefined);
    later(11 * 60);
    provider.down = true;

    try {
      await send(app, "get", "/v1/notes", header).expect(200);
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
      await send(app, "get", "/v1/notes", header).expect(401);
    } finally {
      provider.down = false;
      vi.restoreAllMocks();
    }
  });

  it("refuses the tokens of a key that the provider withdrew", async () => {
    const provider = await testProvider();
    const header = `Bearer ${await provider.sign({}, { expires: "1h" })}`;
    await send(app, "get", "/v1/notes", header).expect(200);
    await provider.rotate();
    later(30 * 60);

    await send(app, "get", "/v1/notes", header).expect(401);
    vi.restoreAllMocks();
  });

  it("asks for the new keys after the provider changes them", async () => {
    const provider = await testProvider();
    await provider.rotate();
    const header = `Bearer ${await provider.sign()}`;
    later(60 * 60);
    provider.down = true;

    const answer = await send(app, "get", "/v1/notes", header).expect(503);
    expect(answer.body).toMatchObject({ code: "PROVIDER_UNAVAILABLE" });

    provider.down = false;

    await send(app, "get", "/v1/notes", header).expect(200);
  });
});
