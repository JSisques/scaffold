// Needs the migrations applied: the database decides who wins a race.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  DateValueObject,
  VersionConflictException,
} from "@jsisques/ddd-kit/domain";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import { NoteBuilder } from "../src/contexts/notes/domain/builders/note/note.builder";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY_TOKEN,
} from "../src/contexts/notes/domain/repositories/note-write/note-write.repository";
import { NoteContentValueObject } from "../src/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteIdValueObject } from "../src/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitleValueObject } from "../src/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { startApp } from "./start-app";

describe("Note persistence (e2e)", () => {
  let app: INestApplication;
  let notes: INoteWriteRepository;

  beforeAll(async () => {
    app = await startApp();
    notes = app.get(NOTE_WRITE_REPOSITORY_TOKEN, { strict: false });
  });

  afterAll(async () => {
    await app.close();
  });

  const create = (id: NoteIdValueObject) => {
    const note = new NoteBuilder()
      .withId(id)
      .withTitle(new NoteTitleValueObject("race"))
      .withContent(new NoteContentValueObject(""))
      .withCreatedAt(new DateValueObject(new Date()))
      .build();
    note.create();
    return note;
  };

  async function expectOneWinner(saves: Promise<void>[]): Promise<void> {
    const results = await Promise.allSettled(saves);
    const lost = results.filter((result) => result.status === "rejected");

    expect(lost).toHaveLength(1);
    expect(lost[0]!.reason).toBeInstanceOf(VersionConflictException);
    expect(lost[0]!.reason).toMatchObject({
      storedVersion: expect.any(Number),
    });
  }

  it("lets one of two inserts of the same id win", async () => {
    const id = NoteIdValueObject.generate();

    await expectOneWinner([notes.save(create(id)), notes.save(create(id))]);
  });

  it("lets one of two concurrent updates win", async () => {
    const id = NoteIdValueObject.generate();
    await notes.save(create(id));
    const first = (await notes.findById(id))!;
    const second = (await notes.findById(id))!;

    await expectOneWinner([notes.save(first), notes.save(second)]);
    await expect(notes.findById(id)).resolves.toMatchObject({ version: 2 });
  });

  it("writes only the columns that change", async () => {
    const id = NoteIdValueObject.generate();
    await notes.save(create(id));
    const note = (await notes.findById(id))!;
    note.update(
      { title: new NoteTitleValueObject("other") },
      new DateValueObject(new Date()),
    );
    const log = vi.spyOn(app.get(MikroORM).config.getLogger(), "logQuery");

    await notes.save(note);

    const updates = log.mock.calls
      .map(([{ query }]) => query)
      .filter((query) => query?.startsWith("update"));
    log.mockRestore();
    expect(updates.join("\n")).toContain('"title"');
    expect(updates.join("\n")).not.toMatch(/"content"|"created_at"/);
    const stored = (await notes.findById(id))!;
    expect(stored.version).toBe(2);
    expect(stored.toPrimitives()).toEqual(note.toPrimitives());
  });

  it("removes the row, unless the note changed since it was read", async () => {
    const id = NoteIdValueObject.generate();
    await notes.save(create(id));
    const old = (await notes.findById(id))!;
    await notes.save((await notes.findById(id))!);

    await expect(notes.delete(old)).rejects.toThrow(VersionConflictException);
    await expect(notes.findById(id)).resolves.not.toBeNull();

    await notes.delete((await notes.findById(id))!);
    await expect(notes.findById(id)).resolves.toBeNull();
  });
});
