// Runs the real command on its own database, so it can start from an empty one.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { MikroORM } from "@mikro-orm/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NoteEntity } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/entities/note/note.entity";
import { mikroOrmOptions } from "../src/core/database/mikro-orm.options";
import { DEFAULT_PAGE_SIZE } from "../src/core/pagination/default-page-size.constants";

const databaseUrl = new URL(process.env["DATABASE_URL"]!);
databaseUrl.pathname = "/scaffold_seed_test";

const seed = (env: Record<string, string> = {}) =>
  promisify(execFile)("pnpm", ["run", "db:seed"], {
    env: { ...process.env, DATABASE_URL: databaseUrl.href, ...env },
  });

describe("db:seed (e2e)", () => {
  let orm: MikroORM;
  const rows = () =>
    orm.em.fork().find(NoteEntity, {}, { orderBy: { id: "asc" } });
  const plainRows = async () => (await rows()).map((row) => ({ ...row }));

  beforeAll(async () => {
    const options = mikroOrmOptions(databaseUrl.href);
    orm = await MikroORM.init({
      ...options,
      entities: [NoteEntity],
      // Or it writes one with the name of this database next to the real one.
      migrations: { ...options.migrations, snapshot: false },
    });
    await orm.schema.ensureDatabase();
    // Every table of every context, also of the ones that this test ignores.
    await orm.em
      .getConnection()
      .execute("drop schema public cascade; create schema public");
    await orm.migrator.up();
  });

  afterAll(async () => {
    await orm.close(true);
  });

  it("does not run in production", async () => {
    await expect(seed({ NODE_ENV: "production" })).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("NODE_ENV is production"),
    });
    await expect(rows()).resolves.toEqual([]);
  }, 60_000);

  it("adds several pages once, and keeps the notes that were there", async () => {
    const own = {
      id: "01890a5d-ac96-774b-bcce-b302099a8057",
      title: "mine",
      content: "",
      createdAt: new Date(0),
      version: 1,
    };
    await orm.em.fork().insert(NoteEntity, own);

    await seed();
    const [first] = await rows();
    expect(first).toMatchObject(own);
    const seeded = (await rows()).slice(1);
    expect(seeded.length).toBeGreaterThan(2 * DEFAULT_PAGE_SIZE);
    for (const key of ["title", "createdAt"] as const) {
      expect(new Set(seeded.map((row) => String(row[key]))).size).toBe(
        seeded.length,
      );
    }
    expect(seeded.every((row) => row.createdAt < new Date())).toBe(true);

    // Someone edits one of the example notes.
    await orm.em
      .fork()
      .nativeUpdate(NoteEntity, { id: seeded[0]!.id }, { title: "edited" });
    const before = await plainRows();
    await seed();

    await expect(plainRows()).resolves.toEqual(before);
  }, 60_000);
});
