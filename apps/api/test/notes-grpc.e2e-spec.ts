// Needs the migrations applied and, for the last tests, the app built. Uses a
// real client of gRPC.
import type { ILogger } from "@jsisques/ddd-kit/application";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";
import {
  credentials,
  makeGenericClientConstructor,
  loadPackageDefinition,
  type ServiceClientConstructor,
  type ServiceError,
  status,
} from "@grpc/grpc-js";
import { loadFileDescriptorSetFromBuffer, loadSync } from "@grpc/proto-loader";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INote } from "@repo/contracts/notes";
import { service as healthService } from "grpc-health-check";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteReadMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { NoteGrpcController } from "../src/contexts/notes/transport/grpc/controllers/note-grpc/note-grpc.controller";
import { accessToken } from "./fake-provider";
import { databaseProxy } from "./database-proxy";
import { freePort } from "./free-port";
import { notesClient, startGrpcApp, unary } from "./grpc-app";

// `core.module.ts` reads it when it is imported: these tests send many calls.
vi.hoisted(() => (process.env["RATE_LIMIT"] = "10000"));

const run = `grpc-${Date.now()}`;

type GrpcApp = Awaited<ReturnType<typeof startGrpcApp>>;

const create = (grpc: GrpcApp, title: string, content = "c") =>
  unary<{ id: string }>((metadata, done) =>
    grpc.client.createNote({ title, content }, metadata, done),
  );

const find = (grpc: GrpcApp, request: object) =>
  unary<{ items: INote[]; total: number; page: number; pageSize: number }>(
    (metadata, done) =>
      grpc.client.findNotesByCriteria(request, metadata, done),
  );

const byTitle = (title: string) => ({
  filters: [
    {
      field: "title",
      operator: "FILTER_OPERATOR_CONTAINS" as const,
      values: [title],
    },
  ],
  sorts: [{ field: "title", direction: "SORT_DIRECTION_ASC" as const }],
});

const update = (
  grpc: GrpcApp,
  request: { id: string; title?: string; content?: string },
) =>
  unary<{ id: string }>((metadata, done) =>
    grpc.client.updateNote(request, metadata, done),
  );

const remove = (grpc: GrpcApp, id: string) =>
  unary<{ id: string }>((metadata, done) =>
    grpc.client.deleteNote({ id }, metadata, done),
  );

/** The `ErrorInfo` reason of the trailers of a failed call. */
const failureOf = async (call: Promise<unknown>) => {
  const error = (await call.then(
    () => {
      throw new Error("The call did not fail");
    },
    (thrown: unknown) => thrown,
  )) as ServiceError;
  const [details] = error.metadata.get("grpc-status-details-bin");
  return {
    code: error.code,
    message: error.details,
    details: details?.toString() ?? "",
  };
};

/** A client of the health service of the port. */
const healthOf = (port: number) => {
  const Health = makeGenericClientConstructor(healthService, "Health");
  const client = new Health(
    `127.0.0.1:${port}`,
    credentials.createInsecure(),
  ) as InstanceType<ServiceClientConstructor>;
  return {
    check: (service = "") =>
      unary<{ status: string }>((metadata, done) =>
        client["check"]!({ service }, metadata, done),
      ),
    close: () => client.close(),
  };
};

/** The answer of the reflection to one request. */
const reflect = async (port: number, request: object) => {
  const proto = path.join(
    path.dirname(createRequire(__filename).resolve("@grpc/reflection")),
    "../proto/grpc/reflection/v1/reflection.proto",
  );
  const { grpc } = loadPackageDefinition(
    loadSync(proto, { defaults: true, oneofs: true }),
  ) as unknown as {
    grpc: {
      reflection: { v1: { ServerReflection: ServiceClientConstructor } };
    };
  };
  const client = new grpc.reflection.v1.ServerReflection(
    `127.0.0.1:${port}`,
    credentials.createInsecure(),
  );
  const call = client["ServerReflectionInfo"]!();
  try {
    call.end(request);
    for await (const answer of call) {
      return answer;
    }
  } finally {
    client.close();
  }
};

/** The services that reflection lists. */
const servicesOf = async (port: number): Promise<string[]> => {
  const { listServicesResponse } = await reflect(port, { listServices: "" });
  return listServicesResponse.service.map(({ name }: { name: string }) => name);
};

describe("Notes over gRPC (e2e)", () => {
  let grpc: GrpcApp;

  beforeAll(async () => {
    grpc = await startGrpcApp();
  });

  afterAll(async () => {
    await grpc.close();
  });

  it("creates a note and finds it", async () => {
    const title = `${run}-found`;
    const { id } = await create(grpc, title);

    const page = await find(grpc, byTitle(title));

    expect(page).toEqual({
      items: [
        {
          id,
          title,
          content: "c",
          createdAt: expect.stringMatching(/^\d{4}-.*Z$/),
          version: 1,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    });
  });

  it("takes a missing text as an empty one, and refuses an empty title", async () => {
    const title = `${run}-empty`;
    await unary((metadata, done) =>
      grpc.client.createNote({ title }, metadata, done),
    );

    const { items } = await find(grpc, byTitle(title));
    expect(items.map(({ content }) => content)).toEqual([""]);

    const failure = await failureOf(create(grpc, ""));
    expect(failure.code).toBe(status.INVALID_ARGUMENT);
    expect(failure.details).toContain("INVALID_REQUEST");
    expect(failure.details).toContain("#/title");
  });

  it("updates only the field that it receives", async () => {
    const title = `${run}-edit`;
    const { id } = await create(grpc, title);

    // No title: it must not arrive as an empty one.
    await expect(update(grpc, { id, content: "other" })).resolves.toEqual({
      id,
    });
    expect((await find(grpc, byTitle(title))).items).toMatchObject([
      { id, title, content: "other", version: 2 },
    ]);

    // An empty content is a value.
    await update(grpc, { id, content: "" });
    expect((await find(grpc, byTitle(title))).items).toMatchObject([
      { id, title, content: "", version: 3 },
    ]);
  });

  it("deletes a note", async () => {
    const title = `${run}-gone`;
    const { id } = await create(grpc, title);

    await expect(remove(grpc, id)).resolves.toEqual({ id });

    expect((await find(grpc, byTitle(title))).total).toBe(0);
  });

  it.each([
    ["update", (id: string) => update(grpc, { id, title: "t" })],
    ["delete", (id: string) => remove(grpc, id)],
  ])(
    "answers NOT_FOUND to the %s of a note that does not exist",
    async (_name, call) => {
      const failure = await failureOf(call(generateUuidV7()));

      expect(failure.code).toBe(status.NOT_FOUND);
      expect(failure.details).toContain("NOTE_NOT_FOUND");
    },
  );

  it("refuses an empty title and changes nothing", async () => {
    const title = `${run}-kept`;
    const { id } = await create(grpc, title);

    const failure = await failureOf(update(grpc, { id, title: "" }));

    expect(failure.code).toBe(status.INVALID_ARGUMENT);
    expect(failure.details).toContain("#/title");
    expect((await find(grpc, byTitle(title))).items).toMatchObject([
      { id, title, content: "c", version: 1 },
    ]);
  });

  it("filters with a list, and by date", async () => {
    for (const name of ["a", "b", "c"]) {
      await create(grpc, `${run}-list-${name}`);
    }

    const page = await find(grpc, {
      filters: [
        {
          field: "title",
          operator: "FILTER_OPERATOR_IN",
          values: [`${run}-list-a`, `${run}-list-c`],
        },
        {
          field: "createdAt",
          operator: "FILTER_OPERATOR_GT",
          values: ["2000-01-01"],
        },
      ],
      sorts: [{ field: "title", direction: "SORT_DIRECTION_DESC" }],
      pagination: { page: 2, pageSize: 1 },
    });

    expect(page.items.map(({ title }) => title)).toEqual([`${run}-list-a`]);
    expect(page).toMatchObject({ total: 2, page: 2, pageSize: 1 });
  });

  const filter = (changes: object) => ({
    filters: [
      {
        field: "title",
        operator: "FILTER_OPERATOR_EQ",
        values: ["a"],
        ...changes,
      },
    ],
  });

  it.each([
    [filter({ operator: undefined }), "filters[0].operator"],
    [filter({ operator: 99 }), "filters[0].operator"],
    [filter({ values: [] }), "filters[0].value"],
    [filter({ values: ["a", "b"] }), "filters[0].value"],
    [
      filter({ operator: "FILTER_OPERATOR_IN", values: [] }),
      "filters[0].value",
    ],
    [filter({ field: "content" }), "filters[0].field"],
    [{ sorts: [{ field: "title" }] }, "sorts[0].direction"],
    [{ pagination: { page: 0 } }, "pagination.page"],
    [{ pagination: { pageSize: 0 } }, "pagination.pageSize"],
    [{ pagination: { pageSize: 101 } }, "pagination.pageSize"],
  ])("refuses %j, naming %s", async (request, parameter) => {
    const failure = await failureOf(find(grpc, request));

    expect(failure.code).toBe(status.INVALID_ARGUMENT);
    expect(failure.details).toContain("google.rpc.ErrorInfo");
    expect(failure.details).toContain("INVALID_REQUEST");
    expect(failure.details).toContain("google.rpc.BadRequest");
    expect(failure.details).toContain(parameter);
  });

  it("takes the default of a missing page and page size", async () => {
    await expect(find(grpc, { pagination: {} })).resolves.toMatchObject({
      page: 1,
      pageSize: 20,
    });
  });

  it("hides and logs an internal error", async () => {
    const log = vi
      .spyOn(grpc.app.get<ILogger>(LOGGER), "log")
      .mockImplementation(() => undefined);
    const repository = grpc.app.get<NoteReadMikroOrmRepository>(
      NOTE_READ_REPOSITORY_TOKEN,
      { strict: false },
    );
    vi.spyOn(repository, "findByCriteria").mockRejectedValue(
      new Error("password=secret"),
    );

    const failure = await failureOf(find(grpc, {}));

    expect(failure.code).toBe(status.INTERNAL);
    expect(failure.details).toContain("INTERNAL_ERROR");
    expect(failure.message + failure.details).not.toContain("secret");
    expect(log).toHaveBeenCalledWith(
      "error",
      "gRPC call failed",
      expect.anything(),
    );
    vi.restoreAllMocks();
  });

  it("sends each note created, until the client leaves", async () => {
    const controller = grpc.app.get(NoteGrpcController, { strict: false });
    const events = controller["created"];
    const received: INote[] = [];
    const call = grpc.client.watchCreatedNotes({});
    call.on("data", (note: INote) => received.push(note));
    call.on("error", () => undefined);
    await vi.waitFor(() => expect(events.observed).toBe(true));
    const title = `${run}-watched`;

    await create(grpc, `${title} 1`);
    await create(grpc, `${title} 2`);

    await vi.waitFor(() => expect(received).toHaveLength(2));
    expect(received).toEqual((await find(grpc, byTitle(title))).items);

    call.cancel();
    await vi.waitFor(() => expect(events.observed).toBe(false));
  });

  it("answers SERVING to the health service, with no token", async () => {
    const health = healthOf(grpc.port);

    await expect(health.check()).resolves.toEqual({ status: "SERVING" });
    await expect(health.check("notes.v1.NotesService")).resolves.toEqual({
      status: "SERVING",
    });
    health.close();
  });

  it("has no reflection by default", async () => {
    await expect(servicesOf(grpc.port)).rejects.toMatchObject({
      code: status.UNIMPLEMENTED,
    });
  });
});

describe("gRPC with reflection (e2e)", () => {
  let grpc: GrpcApp;

  beforeAll(async () => {
    vi.stubEnv("GRPC_REFLECTION", "true");
    grpc = await startGrpcApp();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await grpc.close();
  });

  it("lists the services, with no token", async () => {
    await expect(servicesOf(grpc.port)).resolves.toContain(
      "notes.v1.NotesService",
    );
  });

  // The reflection leaves out the imports of a file, and then grpcurl lists the
  // service but cannot call it.
  it("describes the service with no type of another file", async () => {
    const { fileDescriptorResponse } = await reflect(grpc.port, {
      fileContainingSymbol: "notes.v1.NotesService",
    });
    const [file] = fileDescriptorResponse.fileDescriptorProto as [Buffer];
    // A `FileDescriptorSet` with that file: the tag of its field and the length.
    const length = [(file.length & 0x7f) | 0x80, file.length >> 7];
    const set = Buffer.concat([Buffer.from([0x0a, ...length]), file]);

    expect(loadFileDescriptorSetFromBuffer(set)).toHaveProperty([
      "notes.v1.NotesService",
    ]);
  });
});

describe("gRPC without a database (e2e)", () => {
  let grpc: GrpcApp;

  beforeAll(async () => {
    // Nothing listens on port 1.
    vi.stubEnv("DATABASE_URL", "postgres://none:none@localhost:1/none");
    grpc = await startGrpcApp();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await grpc.close();
  });

  it("says NOT_SERVING to the health service", async () => {
    vi.spyOn(grpc.app.get<ILogger>(LOGGER), "log").mockImplementation(
      () => undefined,
    );
    const health = healthOf(grpc.port);

    await expect(health.check()).resolves.toEqual({ status: "NOT_SERVING" });
    health.close();
  });
});

/** The built app in its own process, as `pnpm start` runs it. */
async function startBuilt(env: Record<string, string>) {
  const child = spawn(process.execPath, [path.resolve("dist/main.js")], {
    env: { ...process.env, NODE_ENV: "production", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  // Not `exit`, which can come before the last output.
  const exited = once(child, "close");
  let output = "";
  const started = new Promise<void>((resolve) => {
    const read = (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes("API listening")) resolve();
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
  });
  await Promise.race([started, exited]);
  return { child, exited, output: () => output };
}

describe("gRPC in the built app (e2e)", () => {
  it.each([
    ["GRPC_PORT", "70000", 'Invalid GRPC_PORT: "70000"'],
    ["GRPC_REFLECTION", "yes", 'Invalid GRPC_REFLECTION: "yes"'],
    ["PORT", "50051", "GRPC_PORT and PORT must differ: both are 50051"],
  ])(
    "does not start with %s=%s",
    async (name, value, message) => {
      const app = await startBuilt({
        PORT: "3000",
        GRPC_PORT: "50051",
        [name]: value,
      });
      const [code, signal] = await app.exited;

      expect({ code, signal }).not.toEqual({ code: 0, signal: null });
      expect(app.output()).toContain(message);
      expect(app.output()).not.toContain("API listening");
    },
    30_000,
  );

  it("finishes the calls in progress on SIGTERM", async () => {
    const port = await freePort();
    const database = await databaseProxy();
    const app = await startBuilt({
      DATABASE_URL: database.url,
      PORT: `${await freePort()}`,
      GRPC_PORT: `${port}`,
    });
    expect(app.output()).toContain("API listening");
    const client = notesClient(port, await accessToken());
    // A stream never ends by itself: the stop cuts it after the grace period.
    const watch = client.watchCreatedNotes({});
    watch.on("error", () => undefined);
    const title = `${run}-sigterm`;
    const findIt = () =>
      unary<{ total: number }>((metadata, done) =>
        client.findNotesByCriteria(byTitle(title), metadata, done),
      );
    await findIt();

    database.hold();
    const call = findIt();
    await vi.waitFor(() => expect(database.held()).toContain(title));
    const stoppedAt = Date.now();
    app.child.kill("SIGTERM");
    await new Promise((resolve) => setTimeout(resolve, 500));
    database.release();

    await expect(call).resolves.toMatchObject({ total: 0 });
    const [, signal] = await app.exited;
    expect(signal).toBe("SIGTERM");
    // Docker kills after 10 seconds.
    expect(Date.now() - stoppedAt).toBeLessThan(9_000);
    client.close();
    database.close();
  }, 30_000);
});
