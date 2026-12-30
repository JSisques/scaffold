// Needs the migrations applied.
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
// gRPC
import request from "supertest";
import { startGrpcApp, unary } from "./grpc-app";
import { signedIn, startApp } from "./start-app";

// `core.module.ts` reads it when it is imported.
const TOKEN = vi.hoisted(
  () => (process.env["METRICS_TOKEN"] = "e2e-metrics-token"),
);

const UUID = /[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}/g;
const title = `metrics-${Date.now()}`;
const content = `content-of-${title}`;

describe("Metrics of the notes (e2e)", () => {
  let app: INestApplication;
  let metrics: string;
  let answers: string[];

  beforeAll(async () => {
    app = await startApp();
    const http = await signedIn(app);
    answers = [
      // REST
      await http.post("/v1/notes").send({ title, content }).expect(201),
      await http.get(`/v1/notes?filter[title][eq]=${title}`).expect(200),
      await http.get(`/missing/${title}`).expect(404),
      // GraphQL
      await http
        .post("/graphql")
        .send({
          query: `mutation { createNote(input: { title: "${title}", content: "${content}" }) { id } }`,
        })
        .expect(200),
      // MCP
      await http
        .post("/mcp")
        .set("accept", "application/json, text/event-stream")
        .send({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "note-create", arguments: { title, content } },
        })
        .expect(200),
      // tRPC
      await http
        .post("/trpc/notes.create")
        .send({ title, content })
        .expect(200),
    ].map(({ text }) => text);
    metrics = (
      await http.get("/metrics").auth(TOKEN, { type: "bearer" }).expect(200)
    ).text;
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    // REST
    ["POST", 201, "/v1/notes"],
    ["GET", 200, "/v1/notes"],
    // GraphQL
    ["POST", 200, "/graphql"],
    // MCP
    ["POST", 200, "/mcp"],
    // tRPC
    ["POST", 200, "/trpc"],
  ])("counts %s %i %s", (method, status, route) => {
    const requests = metrics
      .split("\n")
      .filter((line) => line.startsWith("http_server_request_duration_count{"))
      .filter((line) => line.includes(`http_request_method="${method}"`))
      .filter((line) => line.includes(`http_response_status_code="${status}"`));

    expect(requests.join("\n")).toContain(`http_route="${route}`);
  });

  it("counts the commands and the queries", () => {
    expect(metrics).toMatch(/^bus_message_total\{.*NoteCreateCommand/m);
    expect(metrics).toMatch(/^bus_message_total\{.*NoteFindByCriteriaQuery/m);
  });

  it("created a note with each transport", () => {
    const [rest, , , graphql, mcp, trpc] = answers;

    for (const answer of [rest, graphql, mcp, trpc]) {
      expect(answer?.match(UUID)).toBeTruthy();
    }
  });

  it("has no id, token or data of the notes", () => {
    const ids = answers.flatMap((text) => text.match(UUID) ?? []);

    for (const secret of [...ids, title, content, TOKEN]) {
      expect(metrics).not.toContain(secret);
    }
  });
});

// gRPC
describe("Metrics of the notes over gRPC (e2e)", () => {
  it("counts the calls, with no data of the notes", async () => {
    const grpc = await startGrpcApp();
    await unary((metadata, done) =>
      grpc.client.createNote({ title, content }, metadata, done),
    );

    const { text } = await request(grpc.app.getHttpServer())
      .get("/metrics")
      .auth(TOKEN, { type: "bearer" })
      .expect(200);
    await grpc.close();

    expect(text).toMatch(
      /^rpc_server_call_duration_count\{.*rpc_method="notes\.v1\.NotesService\/CreateNote"/m,
    );
    expect(text).toMatch(/^bus_message_total\{.*NoteCreateCommand/m);
    for (const secret of [title, content, TOKEN]) {
      expect(text).not.toContain(secret);
    }
  });
});
