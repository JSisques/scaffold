// Needs PostgreSQL and Redis. It has a database and a Redis logical database of
// its own: the apps of the other specs also relay and consume, and would take
// its events.
import { setTimeout as sleep } from "node:timers/promises";
import {
  type IDeadLetterQueue,
  type IOutbox,
  type IntegrationEvent,
} from "@jsisques/ddd-kit/application";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";
import { DEAD_LETTER_QUEUE, OUTBOX } from "@jsisques/nestjs-kit/messaging";
import { MikroORM } from "@mikro-orm/postgresql";
import type { INestApplication } from "@nestjs/common";
import { Queue } from "bullmq";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mikroOrmOptions } from "../src/core/database/mikro-orm.options";
import { accessToken } from "./fake-provider";
import { redisProxy } from "./redis-proxy";

const DATABASE = `scaffold_messaging_${process.pid}`;
const DEADLINE = { timeout: 10_000, interval: 50 };
// After an outage, ioredis waits up to 20 seconds before it connects again.
const RECONNECT = { timeout: 45_000, interval: 100 };

describe("Messaging (e2e)", () => {
  let app: INestApplication;
  let admin: MikroORM;
  let database: MikroORM;
  let proxy: Awaited<ReturnType<typeof redisProxy>>;
  // Straight to Redis, also while the proxy is cut.
  let queue: Queue;
  let startApp: () => Promise<INestApplication>;
  let token: string;

  beforeAll(async () => {
    const databaseUrl = new URL(process.env["DATABASE_URL"]!);
    admin = await MikroORM.init(mikroOrmOptions(databaseUrl.href));
    await admin.em.getConnection().execute(`create database "${DATABASE}"`);
    databaseUrl.pathname = `/${DATABASE}`;
    const options = mikroOrmOptions(databaseUrl.href);
    database = await MikroORM.init({
      ...options,
      // Otherwise it writes a snapshot of this database next to the sources.
      migrations: { ...options.migrations, snapshot: false },
    });
    await database.migrator.up();

    const redisUrl = new URL(process.env["REDIS_URL"]!);
    redisUrl.pathname = "/14";
    queue = new Queue("api", { connection: { url: redisUrl.href } });
    await queue.obliterate({ force: true });
    process.env["REDIS_URL"] = redisUrl.href;
    proxy = await redisProxy("up");

    // The app reads them when it is imported and when it starts.
    process.env["DATABASE_URL"] = databaseUrl.href;
    process.env["REDIS_URL"] = proxy.url;
    ({ startApp } = await import("./start-app.js"));
    app = await startApp();
    token = await accessToken();
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    proxy?.close();
    await queue?.obliterate({ force: true });
    await queue?.close();
    await database?.close();
    await admin?.em
      .getConnection()
      .execute(`drop database if exists "${DATABASE}" with (force)`);
    await admin?.close();
  });

  const rows = (sql: string, params: unknown[] = []) =>
    database.em.getConnection().execute<Record<string, unknown>[]>(sql, params);
  const activitiesOf = (noteId: string) =>
    rows("select * from activity where subject_id = ?", [noteId]);
  const outboxRows = () => rows("select * from outbox_messages");
  const deadLetters = () =>
    app.get<IDeadLetterQueue>(DEAD_LETTER_QUEUE).readAll();

  const createNote = async (title: string): Promise<string> => {
    const { body } = await request(app.getHttpServer())
      .post("/v1/notes")
      .auth(token, { type: "bearer" })
      .send({ title, content: "content" })
      .expect(201);
    return body.id;
  };

  /** Creates a note and waits until its event has been delivered. */
  const createDeliveredNote = async (title: string) => {
    const append = vi.spyOn(app.get<IOutbox>(OUTBOX), "append");
    const noteId = await createNote(title);
    const event: IntegrationEvent = append.mock.calls[0]![0];
    append.mockRestore();
    await vi.waitFor(async () => {
      expect(await activitiesOf(noteId)).toHaveLength(1);
      expect(await outboxRows()).toEqual([]);
    }, DEADLINE);
    return { noteId, event };
  };

  const deliver = async (event: IntegrationEvent) => {
    const job = await queue.add(event.name, event);
    await vi.waitFor(async () => {
      expect(await job.getState()).toBe("completed");
    }, DEADLINE);
  };

  it("S1: a created note leaves one line in the activity", async () => {
    const noteId = await createNote("S1");

    await vi.waitFor(async () => {
      expect(await activitiesOf(noteId)).toHaveLength(1);
      expect(await outboxRows()).toEqual([]);
    }, DEADLINE);
    const [note] = await rows("select * from note where id = ?", [noteId]);
    const [activity] = await activitiesOf(noteId);
    expect(activity!["occurred_at"]).toEqual(note!["created_at"]);
  });

  it("S2: a failed command leaves neither a note nor an outbox row", async () => {
    const outbox = app.get<IOutbox>(OUTBOX);
    const append = outbox.append.bind(outbox);
    let noteId = "";
    const spy = vi
      .spyOn(outbox, "append")
      .mockImplementationOnce(async (event) => {
        await append(event);
        noteId = (event.payload as { noteId: string }).noteId;
        throw new Error("fails after the append");
      });

    await request(app.getHttpServer())
      .post("/v1/notes")
      .auth(token, { type: "bearer" })
      .send({ title: "S2", content: "content" })
      .expect(500);

    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
    expect(await rows("select * from note where id = ?", [noteId])).toEqual([]);
    expect(await outboxRows()).toEqual([]);
    expect(await activitiesOf(noteId)).toEqual([]);
  });

  it("S4: the same event twice leaves one line, also without the inbox", async () => {
    const { noteId, event } = await createDeliveredNote("S4");
    const inbox = () =>
      rows("select * from inbox_messages where id = ?", [event.eventId]);

    await deliver(event);
    await deliver(event);
    expect(await activitiesOf(noteId)).toHaveLength(1);

    await rows("delete from inbox_messages where id = ?", [event.eventId]);
    await deliver(event);

    // The handler ran again, since the inbox has it again.
    expect(await inbox()).toHaveLength(1);
    expect(await activitiesOf(noteId)).toHaveLength(1);
    expect(await deadLetters()).toEqual([]);
  });

  it("S4: two events of the same note leave two lines", async () => {
    const { noteId, event } = await createDeliveredNote("S4 two events");

    await deliver({ ...event, eventId: generateUuidV7() });

    expect(await activitiesOf(noteId)).toHaveLength(2);
  });

  it("S5: a payload against the contract ends in the dead letters", async () => {
    const { event } = await createDeliveredNote("S5");
    const before = await rows("select * from activity");
    const invalid = {
      ...event,
      eventId: generateUuidV7(),
      payload: { noteId: "not-a-uuid" },
    };

    await queue.add(invalid.name, invalid);

    await vi.waitFor(async () => {
      expect(await deadLetters()).toMatchObject([
        { event: { eventId: invalid.eventId } },
      ]);
    }, DEADLINE);
    expect(await rows("select * from activity")).toHaveLength(before.length);
    const [entry] = await deadLetters();
    await app.get<IDeadLetterQueue>(DEAD_LETTER_QUEUE).remove(entry!.id);
  });

  it("S7: the outbox is empty after the delivery", async () => {
    await createDeliveredNote("S7");

    expect(await outboxRows()).toEqual([]);
    expect(await deadLetters()).toEqual([]);
  });

  it("S3: with Redis down a note is created, and its event arrives later", async () => {
    proxy.down();

    const noteId = await createNote("S3");

    await request(app.getHttpServer()).get("/health/ready").expect(200);
    // Longer than a pass of the relay, which must not give the event up.
    await sleep(2_500);
    expect(await outboxRows()).toHaveLength(1);
    expect(await activitiesOf(noteId)).toEqual([]);

    proxy.up();

    await vi.waitFor(async () => {
      expect(await activitiesOf(noteId)).toHaveLength(1);
      expect(await outboxRows()).toEqual([]);
    }, RECONNECT);
    expect(await deadLetters()).toEqual([]);
  }, 60_000);

  it("S3: the app starts and closes with Redis down", async () => {
    await app.close();
    proxy.down();
    app = await startApp();

    const noteId = await createNote("S3 start");
    await app.close();
    expect(await outboxRows()).toHaveLength(1);

    proxy.up();
    app = await startApp();

    // The claim of the closed app was released, so there is no lease to wait.
    await vi.waitFor(async () => {
      expect(await activitiesOf(noteId)).toHaveLength(1);
      expect(await outboxRows()).toEqual([]);
    }, RECONNECT);
  }, 60_000);
});
