// Needs the migrations applied and the app built: the SDK has to start before
// the rest of the app, which only happens in the real process.
import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

interface ISpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  attributes: { key: string; value: unknown }[];
}

const MAIN = path.resolve("dist/main.js");
const title = `traces-${Date.now()}`;
const content = `content-of-${title}`;
const token = `token-of-${title}`;

async function listen(server: Server): Promise<number> {
  await once(server.listen(0, "127.0.0.1"), "listening");
  return (server.address() as AddressInfo).port;
}

async function freePort(): Promise<number> {
  const server = createServer();
  const port = await listen(server);
  await once(server.close(), "close");
  return port;
}

/** The built app in its own process, as `pnpm start` runs it. */
async function startProcess(env: Record<string, string>) {
  const port = await freePort();
  const child: ChildProcess = spawn(process.execPath, [MAIN], {
    env: { ...process.env, ...env, NODE_ENV: "production", PORT: `${port}` },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const exited = once(child, "exit");
  let output = "";
  const started = new Promise<void>((resolve) => {
    const read = (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes("API listening")) {
        resolve();
      }
    };
    child.stdout?.on("data", read);
    child.stderr?.on("data", read);
  });
  await Promise.race([started, exited]);
  return {
    http: request(`http://127.0.0.1:${port}`),
    output: () => output,
    stop: async () => {
      child.kill("SIGTERM");
      const [code, signal] = await exited;
      return { code, signal };
    },
  };
}

const logsOf = (output: string): Record<string, unknown>[] =>
  output
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line));

describe("Traces of the notes (e2e)", () => {
  const paths: string[] = [];
  const bodies: string[] = [];
  let collector: Server;
  let beforeStop: number;
  let exit: unknown;
  let output: string;
  let spans: ISpan[];

  beforeAll(async () => {
    collector = createServer((req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        paths.push(req.url ?? "");
        bodies.push(body);
        res.setHeader("content-type", "application/json").end("{}");
      });
    });
    const port = await listen(collector);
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
    spans = bodies.flatMap((body) =>
      JSON.parse(body).resourceSpans.flatMap(
        (resource: { scopeSpans: { spans: ISpan[] }[] }) =>
          resource.scopeSpans.flatMap((scope) => scope.spans),
      ),
    );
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
