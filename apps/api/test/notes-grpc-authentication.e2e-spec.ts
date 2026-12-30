// Needs the migrations applied. Uses a real client of gRPC.
import { Metadata, type ServiceError, status } from "@grpc/grpc-js";
import type { ILogger } from "@jsisques/ddd-kit/application";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INote } from "@repo/contracts/notes";
import type { JWTPayload } from "jose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NoteGrpcController } from "../src/contexts/notes/transport/grpc/controllers/note-grpc/note-grpc.controller";
import { testProvider } from "./fake-provider";
import { notesClient, startGrpcApp, unary } from "./grpc-app";

// `core.module.ts` reads it when it is imported: these tests send many calls.
vi.hoisted(() => (process.env["RATE_LIMIT"] = "10000"));

// The other specs run at the same time and search by their own tag, which this one
// must not contain.
const run = `grpc-guard-${Date.now()}`;

type GrpcApp = Awaited<ReturnType<typeof startGrpcApp>>;
type Client = ReturnType<typeof notesClient>;
type Headers = Record<string, string>;

const create = (client: Client, headers: Headers, title: string) =>
  unary(
    (metadata, done) =>
      client.createNote({ title, content: "" }, metadata, done),
    headers,
  );

const find = (client: Client, headers: Headers, title = run) =>
  unary<{ total: number }>(
    (metadata, done) =>
      client.findNotesByCriteria(
        {
          filters: [
            {
              field: "title",
              operator: "FILTER_OPERATOR_EQ",
              values: [title],
            },
          ],
        },
        metadata,
        done,
      ),
    headers,
  );

// On notes that do not exist: these calls are refused, or answer NOT_FOUND.
const update = (client: Client, headers: Headers, title: string) =>
  unary(
    (metadata, done) =>
      client.updateNote({ id: generateUuidV7(), title }, metadata, done),
    headers,
  );

const remove = (client: Client, headers: Headers) =>
  unary(
    (metadata, done) =>
      client.deleteNote({ id: generateUuidV7() }, metadata, done),
    headers,
  );

/** The stream, what it receives and the error that ends it. */
const watch = (client: Client, headers: Headers) => {
  const metadata = new Metadata();
  Object.entries(headers).forEach(([key, value]) => metadata.set(key, value));
  const call = client.watchCreatedNotes({}, metadata);
  const received: INote[] = [];
  call.on("data", (note: INote) => received.push(note));
  const ended = new Promise<ServiceError>((resolve) =>
    call.on("error", (error) => resolve(error as ServiceError)),
  );
  return { call, received, ended };
};

/** Each method with the permission that it asks for, and one that is not it. */
const METHODS: [
  string,
  string,
  string,
  (client: Client, headers: Headers, title: string) => Promise<unknown>,
][] = [
  ["CreateNote", "notes.write", "notes.read", create],
  ["UpdateNote", "notes.write", "notes.read", update],
  ["DeleteNote", "notes.write", "notes.read", remove],
  ["FindNotesByCriteria", "notes.read", "notes.write", find],
  [
    "WatchCreatedNotes",
    "notes.read",
    "notes.write",
    async (client, headers) => {
      throw await watch(client, headers).ended;
    },
  ],
];

const bearer = async (claims?: JWTPayload): Promise<Headers> => ({
  authorization: `Bearer ${await (await testProvider()).sign(claims)}`,
});

const detailsOf = (error: ServiceError) =>
  String(error.metadata.get("grpc-status-details-bin")[0]);

const watchersOf = (grpc: GrpcApp) =>
  grpc.app.get(NoteGrpcController, { strict: false })["created"];

describe("Authentication over gRPC (e2e)", () => {
  let grpc: GrpcApp;
  /** A client that sends no token of its own. */
  let client: Client;

  beforeAll(async () => {
    grpc = await startGrpcApp();
    client = notesClient(grpc.port);
  });

  afterAll(async () => {
    client.close();
    await grpc.close();
  });

  const count = async (title: string) =>
    (await find(client, await bearer(), title)).total;

  it.each(METHODS)(
    "answers UNAUTHENTICATED to %s without a valid token, and runs nothing",
    async (name, _permission, _other, call) => {
      const title = `${run}-401-${name}`;

      const invalid: Headers[] = [{}, { authorization: "Bearer garbage" }];
      for (const headers of invalid) {
        await expect(call(client, headers, title)).rejects.toMatchObject({
          code: status.UNAUTHENTICATED,
        });
      }
      expect(await count(title)).toBe(0);
      expect(watchersOf(grpc).observed).toBe(false);
    },
  );

  it.each(METHODS)(
    "answers PERMISSION_DENIED to %s without the permission, and runs nothing",
    async (name, _permission, other, call) => {
      const title = `${run}-403-${name}`;
      const headers = await bearer({ scope: other });

      await expect(call(client, headers, title)).rejects.toMatchObject({
        code: status.PERMISSION_DENIED,
      });
      expect(await count(title)).toBe(0);
      expect(watchersOf(grpc).observed).toBe(false);
    },
  );

  it.each(METHODS.slice(1, 3))(
    "lets %s reach its handler with its permission alone",
    async (name, permission, _other, call) => {
      const headers = await bearer({ scope: permission });

      await expect(
        call(client, headers, `${run}-ok-${name}`),
      ).rejects.toMatchObject({ code: status.NOT_FOUND });
    },
  );

  it.each(METHODS.filter(([name]) => /^(Create|FindNotes)/.test(name)))(
    "lets %s in with its permission alone",
    async (name, permission, _other, call) => {
      const headers = await bearer({ scope: permission });

      await expect(
        call(client, headers, `${run}-ok-${name}`),
      ).resolves.toBeDefined();
    },
  );

  it("lets WatchCreatedNotes in with its permission alone", async () => {
    const stream = watch(client, await bearer({ scope: "notes.read" }));
    await vi.waitFor(() => expect(watchersOf(grpc).observed).toBe(true));

    await create(client, await bearer(), `${run}-watched`);

    await vi.waitFor(() =>
      expect(stream.received.map(({ title }) => title)).toContain(
        `${run}-watched`,
      ),
    );
    stream.call.cancel();
    await vi.waitFor(() => expect(watchersOf(grpc).observed).toBe(false));
  });

  it("does not mix the permissions of concurrent calls", async () => {
    const reader = await bearer({ sub: "reader", scope: "notes.read" });
    const writer = await bearer({ sub: "writer", scope: "notes.write" });
    const title = `${run}-mixed`;
    const allowed = (call: Promise<unknown>) =>
      call.then(
        () => true,
        () => false,
      );

    const answers = await Promise.all(
      [reader, writer, reader, writer].flatMap((headers) => [
        allowed(create(client, headers, title)),
        allowed(find(client, headers)),
      ]),
    );

    expect(answers).toEqual([
      ...[false, true, true, false],
      ...[false, true, true, false],
    ]);
  });

  it("ends the stream with UNAUTHENTICATED when the token expires", async () => {
    // `exp` may have decimals.
    const token = await (
      await testProvider()
    ).sign({ exp: Date.now() / 1000 + 2.0001 }, { expires: null });
    const opened = performance.now();

    const error = await watch(client, { authorization: `Bearer ${token}` })
      .ended;

    expect(error.code).toBe(status.UNAUTHENTICATED);
    expect(performance.now() - opened).toBeGreaterThan(1_000);
    expect(watchersOf(grpc).observed).toBe(false);
  }, 10_000);

  it("limits the open streams of each user, over all of its connections", async () => {
    const reader = await bearer({ sub: `${run}-streams`, scope: "notes.read" });
    const other = notesClient(grpc.port);
    /** Until every stream is open: it only gets the notes created from then on. */
    const receive = async (streams: ReturnType<typeof watch>[], name: string) =>
      vi.waitFor(async () => {
        await create(client, await bearer(), `${run}-${name}`);
        for (const { received } of streams) {
          expect(received.map(({ title }) => title)).toContain(
            `${run}-${name}`,
          );
        }
      });
    try {
      const open = [client, client, client, other, other].map((connection) =>
        watch(connection, reader),
      );
      await receive(open, "open");

      for (const connection of [client, other]) {
        const { code } = await watch(connection, reader).ended;
        expect(code).toBe(status.RESOURCE_EXHAUSTED);
      }
      await receive(open, "still-open");

      open[0]!.call.cancel();
      // The server takes a moment to know that the client left.
      await vi.waitFor(async () => {
        const next = watch(client, reader);
        const refused = next.ended.then((error) => {
          throw error;
        });
        await Promise.race([receive([next], "next"), refused]);
        next.call.cancel();
      });
      open.forEach(({ call }) => call.cancel());
      await vi.waitFor(() => expect(watchersOf(grpc).observed).toBe(false));
    } finally {
      other.close();
    }
  }, 10_000);
});

describe("gRPC while the provider does not answer (e2e)", () => {
  let grpc: GrpcApp;

  beforeAll(async () => {
    grpc = await startGrpcApp();
    (await testProvider()).down = true;
  });

  afterAll(async () => {
    (await testProvider()).down = false;
    vi.restoreAllMocks();
    await grpc.close();
  });

  it.each(METHODS)("answers UNAVAILABLE to %s", async (name, ...method) => {
    vi.spyOn(grpc.app.get<ILogger>(LOGGER), "log").mockImplementation(
      () => undefined,
    );
    const [, , call] = method;

    const error = (await call(grpc.client, {}, `${run}-503-${name}`).catch(
      (thrown: unknown) => thrown,
    )) as ServiceError;

    expect(error.code).toBe(status.UNAVAILABLE);
    expect(detailsOf(error)).toContain("PROVIDER_UNAVAILABLE");
  });
});
