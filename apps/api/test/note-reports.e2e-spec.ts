// Needs PostgreSQL with the migrations of both apps applied, Redis, and the
// worker built: `pnpm --filter "@repo/worker..." build`.
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import { NOTE_REPORT_JOB } from "@repo/contracts/note-report";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import request from "supertest";
import { redisProxy } from "./redis-proxy";
import { accessToken } from "./fake-provider";
import { startApp } from "./start-app";

const freePort = async () => {
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, done));
  const { port } = server.address() as { port: number };
  await new Promise((done) => server.close(done));
  return port;
};

/** The built worker, as `pnpm start` runs it, with the same services. */
async function startWorker() {
  const child = spawn(
    process.execPath,
    [join(__dirname, "../../worker/dist/main.js")],
    { env: { ...process.env, WORKER_PORT: `${await freePort()}` } },
  );
  let output = "";
  child.stdout.on("data", (data) => (output += data));
  child.stderr.on("data", (data) => (output += data));
  const exit = new Promise((done) => child.once("exit", done));
  onTestFinished(async () => {
    child.kill("SIGTERM");
    await exit;
  });
  return {
    output: () => (child.exitCode === null ? "" : output),
  };
}

let token: string;
beforeAll(async () => {
  token = await accessToken();
});

const post = (app: INestApplication) =>
  request(app.getHttpServer())
    .post("/v1/notes/reports")
    .auth(token, { type: "bearer" });

const createNote = (app: INestApplication) =>
  request(app.getHttpServer())
    .post("/v1/notes")
    .auth(token, { type: "bearer" })
    .send({ title: "Report", content: "" })
    .expect(201);

describe("Note reports (e2e)", () => {
  const connection = new Redis(process.env["REDIS_URL"]!, {
    maxRetriesPerRequest: null,
  });
  const queue = new Queue(NOTE_REPORT_JOB.queue, {
    connection,
    prefix: NOTE_REPORT_JOB.prefix,
  });
  let app: INestApplication;

  const query = <T>(sql: string, params: unknown[]): Promise<T[]> =>
    app.get(MikroORM).em.getConnection().execute(sql, params);
  const reportsOf = (id: string) =>
    query<{ note_count: number; requested_at: Date; created_at: Date }>(
      "select note_count, requested_at, created_at from note_report where id = ?",
      [id],
    );
  const countNotes = async (until: Date) => {
    const [row] = await query<{ total: string }>(
      "select count(*) as total from note where created_at <= ?",
      [until],
    );
    return Number(row!.total);
  };

  beforeAll(async () => {
    app = await startApp();
    // Until the first connection opens, the api cannot enqueue.
    await vi.waitFor(() => post(app).expect(202));
    await queue.obliterate({ force: true });
  });

  afterAll(async () => {
    await app.close();
    await queue.obliterate({ force: true });
    await queue.close();
    connection.disconnect();
  });

  it("answers 202 without a worker, which stores one report when it is back", async () => {
    await createNote(app);
    await createNote(app);
    const before = await countNotes(new Date());

    const response = await post(app).expect(202);

    const { jobId } = response.body as { jobId: string };
    expect(response.body).toEqual({ jobId: expect.any(String) });
    await expect(queue.getJobState(jobId)).resolves.toBe("waiting");
    await expect(reportsOf(jobId)).resolves.toEqual([]);
    const job = (await queue.getJob(jobId))!;
    expect(job.opts).toMatchObject({
      attempts: 3,
      backoff: { type: "exponential", delay: 1_000 },
    });
    // Created after the request, so the report does not count it.
    await createNote(app);

    const worker = await startWorker();
    await vi.waitFor(
      async () => {
        expect(worker.output()).toBe("");
        expect(await job.getState()).toBe("completed");
      },
      { timeout: 15_000, interval: 100 },
    );

    const [report, ...others] = await reportsOf(jobId);
    expect(others).toEqual([]);
    const requestedAt = new Date(report!.requested_at);
    expect(requestedAt.toISOString()).toBe(job.data.requestedAt);
    expect(report!.note_count).toBeGreaterThanOrEqual(before);
    expect(report!.note_count).toBeLessThanOrEqual(
      await countNotes(requestedAt),
    );

    // The same job, delivered again.
    await job.retry("completed");
    await vi.waitFor(
      async () => {
        expect(await queue.getJob(jobId)).toMatchObject({ attemptsMade: 2 });
        expect(await job.getState()).toBe("completed");
      },
      { timeout: 10_000, interval: 100 },
    );
    await expect(reportsOf(jobId)).resolves.toEqual([report]);
  }, 40_000);
});

describe("Note reports without Redis (e2e)", () => {
  const url = process.env["REDIS_URL"]!;
  const closers: (() => unknown)[] = [];

  async function start(state: "up" | "down" | "silent") {
    const proxy = await redisProxy(state);
    process.env["REDIS_URL"] = proxy.url;
    const app = await startApp();
    process.env["REDIS_URL"] = url;
    vi.spyOn(app.get<ILogger>(LOGGER), "log").mockImplementation(
      () => undefined,
    );
    closers.push(
      () => app.close(),
      () => proxy.close(),
    );
    return { app, proxy };
  }

  /** How long the 503 takes, in ms. */
  async function refused(app: INestApplication) {
    const startedAt = performance.now();
    const response = await post(app).timeout(5_000).expect(503);
    expect(response.body).toMatchObject({
      status: 503,
      code: "JOB_NOT_PUBLISHED",
    });
    expect(JSON.stringify(response.body)).not.toContain("redis://");
    return performance.now() - startedAt;
  }

  const accepted = (app: INestApplication) =>
    vi.waitFor(() => post(app).expect(202), {
      timeout: 15_000,
      interval: 200,
    });

  async function theRestWorks(app: INestApplication) {
    await createNote(app);
    await request(app.getHttpServer())
      .get("/v1/notes")
      .auth(token, { type: "bearer" })
      .expect(200);
    const ready = await request(app.getHttpServer())
      .get("/health/ready")
      .expect(200);
    expect(ready.body.indicators).toEqual({ database: { status: "healthy" } });
  }

  afterAll(async () => {
    for (const close of closers) await close();
    // The jobs that these tests did enqueue.
    const connection = new Redis(url, { maxRetriesPerRequest: null });
    const queue = new Queue(NOTE_REPORT_JOB.queue, {
      connection,
      prefix: NOTE_REPORT_JOB.prefix,
    });
    await queue.obliterate({ force: true });
    await queue.close();
    connection.disconnect();
    vi.restoreAllMocks();
  });

  it.each(["down", "silent"] as const)(
    "starts with a Redis that is %s, answers 503 at once and recovers",
    async (state) => {
      const { app, proxy } = await start(state);

      await expect(refused(app)).resolves.toBeLessThan(1_000);
      await theRestWorks(app);

      proxy.up();
      await accepted(app);
    },
    30_000,
  );

  it("answers 503 while a Redis it used is down, and recovers", async () => {
    const { app, proxy } = await start("up");
    await accepted(app);

    proxy.down();
    await vi.waitFor(() => refused(app));
    await expect(refused(app)).resolves.toBeLessThan(1_000);
    await theRestWorks(app);

    proxy.up();
    await accepted(app);
  }, 30_000);

  it("answers 503 within the command timeout when Redis stops answering", async () => {
    const { app, proxy } = await start("up");
    await accepted(app);

    proxy.silence();
    await expect(refused(app)).resolves.toBeLessThan(3_500);
    await theRestWorks(app);

    proxy.up();
    await accepted(app);
  }, 30_000);

  it("closes its connection with the app, also while Redis is down", async () => {
    const proxy = await redisProxy("down");
    onTestFinished(() => proxy.close());
    process.env["REDIS_URL"] = proxy.url;
    const app = await startApp();
    process.env["REDIS_URL"] = url;
    await vi.waitFor(() => expect(proxy.connections()).toBeGreaterThan(1));

    await app.close();
    const connections = proxy.connections();

    // An open one would try again within 2 seconds.
    await sleep(2_500);
    expect(proxy.connections()).toBe(connections);
  }, 10_000);

  it("does not start without REDIS_URL", async () => {
    process.env["REDIS_URL"] = "";
    onTestFinished(() => {
      process.env["REDIS_URL"] = url;
    });

    await expect(startApp()).rejects.toThrow("Missing REDIS_URL");
  });
});
