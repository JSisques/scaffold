// Needs the migrations applied. Compares the answers of gRPC with those of REST,
// so it goes away with either of them.
import { type ServiceError, status } from "@grpc/grpc-js";
import type { INote } from "@repo/contracts/notes";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NoteGrpcController } from "../src/contexts/notes/transport/grpc/controllers/note-grpc/note-grpc.controller";
import { startGrpcApp, unary } from "./grpc-app";
import { signedIn } from "./start-app";

// The other specs run at the same time and search by their own tag, which this one
// must not contain.
const run = `grpc-compared-${Date.now()}`;

describe("Notes over gRPC, as over REST (e2e)", () => {
  let grpc: Awaited<ReturnType<typeof startGrpcApp>>;
  let http: Awaited<ReturnType<typeof signedIn>>;

  beforeAll(async () => {
    grpc = await startGrpcApp();
    http = await signedIn(grpc.app);
  });

  afterAll(async () => {
    await grpc.close();
  });

  it("creates notes and finds them as REST does", async () => {
    for (const title of ["b", "a", "c"]) {
      await unary((metadata, done) =>
        grpc.client.createNote(
          { title: `${run} ${title}`, content: "content" },
          metadata,
          done,
        ),
      );
    }

    const found = await unary<{ items: INote[] }>((metadata, done) =>
      grpc.client.findNotesByCriteria(
        {
          filters: [
            {
              field: "title",
              operator: "FILTER_OPERATOR_CONTAINS",
              values: [run],
            },
          ],
          sorts: [{ field: "title", direction: "SORT_DIRECTION_ASC" }],
          pagination: { page: 2, pageSize: 2 },
        },
        metadata,
        done,
      ),
    );
    const rest = await http
      .get(
        `/v1/notes?filter[title][contains]=${run}&sort=title&page=2&pageSize=2`,
      )
      .expect(200);

    expect(found).toEqual(rest.body);
  });

  it.each([
    { title: "", content: "" },
    { title: "a".repeat(121), content: "" },
    { title: "a\0b", content: "" },
    { title: "a", content: "a\0b" },
  ])("answers the problem of REST to the input %j", async (input) => {
    const rest = await http.post("/v1/notes").send(input).expect(400);
    const error = (await unary((metadata, done) =>
      grpc.client.createNote(input, metadata, done),
    ).catch((thrown: unknown) => thrown)) as ServiceError;
    const details = String(error.metadata.get("grpc-status-details-bin")[0]);

    expect(error.code).toBe(status.INVALID_ARGUMENT);
    expect(details).toContain(rest.body.code);
    for (const issue of rest.body.errors) {
      expect(details).toContain(issue.pointer);
      expect(details).toContain(issue.code);
    }
  });

  it("sends to its stream a note created over REST", async () => {
    const events = grpc.app.get(NoteGrpcController, { strict: false })[
      "created"
    ];
    const received: INote[] = [];
    const call = grpc.client.watchCreatedNotes({});
    call.on("data", (note: INote) => received.push(note));
    call.on("error", () => undefined);
    await vi.waitFor(() => expect(events.observed).toBe(true));
    const title = `${run}-created`;

    await http.post("/v1/notes").send({ title, content: "" }).expect(201);

    await vi.waitFor(() => expect(received).toHaveLength(1));
    const rest = await http
      .get(`/v1/notes?filter[title][eq]=${title}`)
      .expect(200);
    expect(received).toEqual(rest.body.items);
    call.cancel();
  });
});
