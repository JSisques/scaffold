// Needs the migrations applied and the app built: the SDK has to start before
// the rest of the app, which only happens in the real process.
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { notesClient, unary } from "./grpc-app";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accessToken } from "./fake-provider";
import {
  freePort,
  type ISpan,
  logsOf,
  spansOf,
  startCollector,
  startProcess,
} from "./traced-process";

const title = `traces-${Date.now()}`;
const content = `content-of-${title}`;
let token: string;

// setup:if rest
describe("Traces of the notes (e2e)", () => {
  let paths: string[];
  let bodies: string[];
  let collector: Server;
  let beforeStop: number;
  let exit: unknown;
  let output: string;
  let spans: ISpan[];

  beforeAll(async () => {
    const { port, ...received } = await startCollector();
    ({ collector, paths, bodies } = received);
    token = await accessToken();
    const app = await startProcess({
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${port}`,
      // Only the shutdown sends them.
      OTEL_BSP_SCHEDULE_DELAY: "600000",
    });
    await app.http
      .post("/v1/notes")
      .set("authorization", `Bearer ${token}`)
      .send({ title, content })
      .expect(201);
    await app.http
      .get(`/v1/notes?filter[title][eq]=${title}&token=${token}`)
      .expect(200);
    beforeStop = bodies.length;
    exit = await app.stop();
    output = app.output();
    spans = spansOf(bodies);
  }, 60_000);

  afterAll(() => {
    collector.close();
  });

  const traceOf = (handler: string) => {
    const { traceId } = spans.find(({ name }) => name === handler)!;
    return spans.filter((span) => span.traceId === traceId);
  };

  it("gives one trace to POST /v1/notes, with its command and its queries", () => {
    const trace = traceOf("NoteCreateHandler");
    const command = trace.find(({ name }) => name === "NoteCreateHandler")!;
    const roots = trace.filter(({ parentSpanId }) => !parentSpanId);
    const queries = trace
      .filter(({ parentSpanId }) => parentSpanId === command.spanId)
      .map(({ name }) => name);

    expect(roots.map(({ name }) => name)).toEqual(["POST"]);
    expect(command.parentSpanId).toBe(roots[0]?.spanId);
    expect(queries.join()).toMatch(/pg\.query:INSERT.*pg\.query:COMMIT/i);
  });

  it("writes the id of the trace in the logs of the request", () => {
    const [{ traceId }] = traceOf("NoteCreateHandler") as [ISpan];
    const logs = logsOf(output).filter((log) =>
      JSON.stringify(log).includes("NoteCreateCommand"),
    );

    expect(logs).not.toHaveLength(0);
    for (const log of logs) {
      expect(log["trace_id"]).toBe(traceId);
    }
  });

  it("sends only traces, with no body, token or value of a query", () => {
    expect(new Set(paths)).toEqual(new Set(["/v1/traces"]));
    expect(traceOf("NoteFindByCriteriaHandler").length).toBeGreaterThan(2);
    for (const secret of [title, content, token]) {
      expect(bodies.join()).not.toContain(secret);
    }
  });

  it("sends the last traces on SIGTERM, and then exits", () => {
    expect(beforeStop).toBe(0);
    expect(spans).not.toHaveLength(0);
    expect(exit).toEqual({ code: null, signal: "SIGTERM" });
  });

  it("keeps answering, and stops, when the destination is down", async () => {
    const app = await startProcess({
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${await freePort()}`,
      OTEL_BSP_SCHEDULE_DELAY: "1",
    });

    await app.http.post("/v1/notes").send({ title, content }).expect(201);
    await app.http.get("/health/ready").expect(200);

    expect(await app.stop()).toEqual({ code: null, signal: "SIGTERM" });
  }, 30_000);

  it("sends the traces when the endpoint has spaces around it", async () => {
    const { port } = collector.address() as AddressInfo;
    const before = bodies.length;
    const app = await startProcess({
      OTEL_EXPORTER_OTLP_ENDPOINT: ` http://127.0.0.1:${port} `,
    });
    await app.http.get("/v1/notes").expect(200);
    await app.stop();

    expect(paths.slice(before)).toContain("/v1/traces");
  }, 30_000);

  it("does not trace without an endpoint", async () => {
    const app = await startProcess({ OTEL_EXPORTER_OTLP_ENDPOINT: "" });
    await app.http.get("/v1/notes").expect(200);
    await app.stop();

    expect(app.output()).toContain("NoteFindByCriteriaQuery");
    expect(app.output()).not.toContain("trace_id");
  }, 30_000);
});
// setup:end

// setup:if grpc
describe("Traces of the notes over gRPC (e2e)", () => {
  let collector: Server;
  let bodies: string[];
  let output: string;
  let spans: ISpan[];

  beforeAll(async () => {
    const { port, ...received } = await startCollector();
    ({ collector, bodies } = received);
    const app = await startProcess({
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${port}`,
    });
    token = await accessToken();
    const client = notesClient(app.grpcPort, token);
    await unary((metadata, done) =>
      client.createNote({ title, content }, metadata, done),
    );
    client.close();
    await app.stop();
    output = app.output();
    spans = spansOf(bodies);
  }, 60_000);

  afterAll(() => {
    collector.close();
  });

  const command = () => spans.find(({ name }) => name === "NoteCreateHandler")!;
  const trace = () =>
    spans.filter(({ traceId }) => traceId === command().traceId);

  it("gives one trace to a call, with its command and its queries", () => {
    const roots = trace().filter(({ parentSpanId }) => !parentSpanId);
    const queries = trace()
      .filter(({ parentSpanId }) => parentSpanId === command().spanId)
      .map(({ name }) => name);

    expect(roots.map(({ name }) => name)).toEqual([
      "grpc.notes.v1.NotesService/CreateNote",
    ]);
    expect(command().parentSpanId).toBe(roots[0]?.spanId);
    expect(queries.join()).toMatch(/pg\.query:INSERT.*pg\.query:COMMIT/i);
  });

  it("writes the id of the trace in the logs of the call", () => {
    const logs = logsOf(output).filter((log) =>
      JSON.stringify(log).includes("NoteCreateCommand"),
    );

    expect(logs).not.toHaveLength(0);
    for (const log of logs) {
      expect(log["trace_id"]).toBe(command().traceId);
    }
  });

  it("has no metadata or data of the note", () => {
    for (const secret of [title, content, token]) {
      expect(bodies.join()).not.toContain(secret);
    }
  });
});
// setup:end
