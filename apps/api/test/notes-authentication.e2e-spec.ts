// The authentication over each transport. Needs the migrations applied.
import { randomUUID } from "node:crypto";
import {
  currentExecutionContext,
  type ILogger,
} from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { MikroORM } from "@mikro-orm/postgresql";
import type { INestApplication } from "@nestjs/common";
import type { JWTPayload } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  type INoteReportQueuePort,
  NOTE_REPORT_QUEUE_PORT_TOKEN,
} from "../src/contexts/note-reports/application/ports/note-report-queue/note-report-queue.port";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteReadMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { accessToken, type ISignOptions, testProvider } from "./fake-provider";
import { startApp } from "./start-app";

const run = `auth-notes-${Date.now()}`;

// One app answers all of these calls. `core.module.ts` reads it when it is imported.
vi.hoisted(() => (process.env["RATE_LIMIT"] = "10000"));

interface IAnswer {
  status: number;
  /** The `status` of the error, which some transports give in a 200. */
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

// setup:if graphql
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
// setup:end

// setup:if mcp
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
// setup:end

// setup:if rest|trpc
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
// setup:end

// setup:if rest|mcp|trpc
const note = (title: string) => ({ title, content: "" });
// setup:end

// The notes are read and written with SQL, so no transport depends on another.
const execute = (app: INestApplication, sql: string, params: unknown[]) =>
  app.get(MikroORM).em.getConnection().execute(sql, params);

const count = async (app: INestApplication, title: string) => {
  const [row] = await execute(
    app,
    "select count(*)::int as total from note where title = ?",
    [title],
  );
  return row?.total;
};

let targets = 0;
/**
 * Calls an update or a delete on a new note. A refused one leaves the note as it
 * was: the title of the update is not there, and the note still is.
 */
const onNote =
  (call: (id: string) => Call): Call =>
  async (app, authorization, title) => {
    const id = randomUUID();
    const target = `${run}-target-${targets++}`;
    await execute(
      app,
      "insert into note (id, title, content, created_at, version) values (?, ?, '', now(), 1)",
      [id, target],
    );
    const answer = await call(id)(app, authorization, title);
    if (statusOf(answer) >= 300) {
      expect(await count(app, target)).toBe(1);
    }
    return answer;
  };

// setup:if graphql
const mutation = (name: string, input: string) =>
  graphql(() => `mutation { ${name}(input: ${input}) { id } }`);
// setup:end

const READS: [string, Call][] = [
  ["REST list", rest("get", "/v1/notes")], // setup:if rest
  ["GraphQL query", graphql(() => "{ notes { total } }")], // setup:if graphql
  ["MCP find", mcp("note-find-by-criteria", () => ({}))], // setup:if mcp
  ["tRPC query", rest("get", "/trpc/notes.findByCriteria?input=%7B%7D")], // setup:if trpc
];

const WRITES: [string, Call][] = [
  // setup:if rest
  ["REST create", rest("post", "/v1/notes", note)],
  [
    "REST update",
    onNote((id) => rest("patch", `/v1/notes/${id}`, (title) => ({ title }))),
  ],
  ["REST delete", onNote((id) => rest("delete", `/v1/notes/${id}`))],
  // setup:end
  // setup:if graphql
  [
    "GraphQL mutation",
    graphql(
      (title) =>
        `mutation { createNote(input: { title: "${title}", content: "" }) { id } }`,
    ),
  ],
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
  // setup:end
  // setup:if mcp
  ["MCP create", mcp("note-create", note)],
  [
    "MCP update",
    onNote((id) => mcp("note-update", (title) => ({ id, title }))),
  ],
  ["MCP delete", onNote((id) => mcp("note-delete", () => ({ id })))],
  // setup:end
  // setup:if trpc
  ["tRPC mutation", rest("post", "/trpc/notes.create", note)],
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
  // setup:end
];

// setup:if trpc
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
// setup:end

const SUBSCRIBED_READS: [string, Call][] = [
  ...READS,
  ["tRPC subscription", SUBSCRIPTION], // setup:if trpc
];

const WRITES_AND_JOBS: [string, Call][] = [
  ...WRITES,
  ["REST report", rest("post", "/v1/notes/reports")], // setup:if jobs
];

const statusOf = ({ status, error }: IAnswer) => error ?? status;

describe("Authentication over each transport (e2e)", () => {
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
  ];

  it.each(REFUSED)(
    "answers 401 on every transport to %s, and runs nothing",
    async (name, authorization) => {
      const header = await authorization();
      const title = `${run}-401-${name.replaceAll(/\W/g, "-")}`;

      for (const [transport, call] of [
        ...SUBSCRIBED_READS,
        ...WRITES_AND_JOBS,
      ]) {
        const answer = await call(app, header, title);
        expect(statusOf(answer), transport).toBe(401);
      }
      expect(await count(app, title)).toBe(0);
    },
  );

  // setup:if mcp
  it("challenges a request without a token over MCP", async () => {
    const { status, headers } = await request(app.getHttpServer())
      .post("/mcp")
      .send({});

    expect(status).toBe(401);
    expect(headers["www-authenticate"]).toContain("Bearer");
  });
  // setup:end

  it.each(WRITES_AND_JOBS)(
    "refuses %s without the permission, and runs nothing",
    async (name, call) => {
      // setup:if jobs
      const enqueue = vi.spyOn(
        app.get<INoteReportQueuePort>(NOTE_REPORT_QUEUE_PORT_TOKEN, {
          strict: false,
        }),
        "enqueue",
      );
      // setup:end
      const title = `${run}-403-${name.replaceAll(/\W/g, "-")}`;
      const header = await sign({ scope: "notes.read" });

      expect(statusOf(await call(app, header, title))).toBe(403);
      expect(await count(app, title)).toBe(0);
      // setup:if jobs
      expect(enqueue).not.toHaveBeenCalled();
      enqueue.mockRestore();
      // setup:end
    },
  );

  it.each(SUBSCRIBED_READS)(
    "refuses %s without the permission",
    async (_name, call) => {
      const header = await sign({ scope: "notes.write" });

      expect(statusOf(await call(app, header, run))).toBe(403);
    },
  );

  // setup:if trpc
  it("answers 403 over tRPC before it looks at the input", async () => {
    const header = await sign({ scope: "" });

    await send(app, "post", "/trpc/notes.create", header, { title: 1 }).expect(
      403,
    );
  });
  // setup:end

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
});

// setup:if trpc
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
// setup:end

describe("Provider that does not answer, over each transport (e2e)", () => {
  it("answers 503, and logs no token", async () => {
    const provider = await testProvider();
    const app = await startApp();
    const log = vi
      .spyOn(app.get<ILogger>(LOGGER), "log")
      .mockImplementation(() => undefined);
    provider.down = true;
    const token = await accessToken();
    const header = `Bearer ${token}`;

    try {
      for (const [name, call] of SUBSCRIBED_READS) {
        expect(statusOf(await call(app, header, run)), name).toBe(503);
      }
      expect(JSON.stringify(log.mock.calls)).not.toContain(token);
    } finally {
      provider.down = false;
      log.mockRestore();
      await app.close();
    }
  });
});
