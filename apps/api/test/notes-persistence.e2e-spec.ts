// Needs the migrations applied: the database decides who wins a race.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  DateValueObject,
  VersionConflictException,
} from "@jsisques/ddd-kit/domain";
import type { INestApplication } from "@nestjs/common";
import { NoteBuilder } from "../src/contexts/notes/domain/builders/note/note.builder";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY,
} from "../src/contexts/notes/domain/repositories/note-write/note-write.repository";
import { NoteContent } from "../src/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteId } from "../src/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitle } from "../src/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { startApp } from "./start-app";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";

describe("Note persistence (e2e)", () => {
  let app: INestApplication;
  let notes: INoteWriteRepository;

  beforeAll(async () => {
    app = await startApp();
    notes = app.get(NOTE_WRITE_REPOSITORY, { strict: false });
  });

  afterAll(async () => {
    await app.close();
  });

  const create = (id: NoteId) => {
    const note = new NoteBuilder()
      .withId(id)
      .withTitle(new NoteTitle({ value: "race" }))
      .withContent(new NoteContent({ value: "" }))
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
    const id = new NoteId({ value: generateUuidV7() });

    await expectOneWinner([notes.save(create(id)), notes.save(create(id))]);
  });

  it("lets one of two concurrent updates win", async () => {
    const id = new NoteId({ value: generateUuidV7() });
    await notes.save(create(id));
    const first = (await notes.findById(id))!;
    const second = (await notes.findById(id))!;

    await expectOneWinner([notes.save(first), notes.save(second)]);
    await expect(notes.findById(id)).resolves.toMatchObject({ version: 2 });
  });
});
