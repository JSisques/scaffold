import type { IEventBus } from "@jsisques/ddd-kit/application";
import { VersionConflictException } from "@jsisques/ddd-kit/domain";
import { UniqueConstraintViolationException } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";
import { Note } from "../../../../../domain/aggregates/note/note.aggregate";
import { NoteContent } from "../../../../../domain/value-objects/note-content/note-content.vo";
import { NoteId } from "../../../../../domain/value-objects/note-id/note-id.vo";
import { NoteTitle } from "../../../../../domain/value-objects/note-title/note-title.vo";
import { NoteMapper } from "../../mappers/note/note.mapper";
import { NoteWriteMikroOrmRepository } from "./note-write-mikro-orm.repository";

const id = new NoteId({ value: "01890a5d-ac96-774b-bcce-b302099a8057" });
const create = () =>
  Note.create({
    id,
    title: new NoteTitle({ value: "title" }),
    content: new NoteContent({ value: "" }),
    createdAt: new Date(0),
  });

describe("NoteWriteMikroOrmRepository", () => {
  const fork = {
    insert: jest.fn(),
    nativeUpdate: jest.fn(),
    findOne: jest.fn(),
  };
  const publish = jest.fn();
  const repository = new NoteWriteMikroOrmRepository(
    { fork: () => fork } as unknown as EntityManager,
    new NoteMapper(),
    { publish } as unknown as IEventBus,
  );

  beforeEach(() => jest.resetAllMocks());

  it("inserts a new note at the next version, then publishes", async () => {
    const note = create();
    const events = note.peekDomainEvents();

    await repository.save(note);

    expect(fork.insert.mock.calls[0]![1]).toMatchObject({ version: 1 });
    expect(publish).toHaveBeenCalledWith(events);
    expect(publish.mock.invocationCallOrder[0]!).toBeGreaterThan(
      fork.insert.mock.invocationCallOrder[0]!,
    );
    expect(note.version).toBe(1);
    expect(note.peekDomainEvents()).toEqual([]);
  });

  it("updates only the version it was loaded at", async () => {
    const note = create();
    await repository.save(note);
    fork.nativeUpdate.mockResolvedValue(1);

    await repository.save(note);

    expect(fork.nativeUpdate.mock.calls[0]![1]).toEqual({
      id: id.value,
      version: 1,
    });
    expect(note.version).toBe(2);
  });

  it.each([
    [
      "the insert of a taken id",
      0,
      () =>
        fork.insert.mockRejectedValue(
          new UniqueConstraintViolationException(new Error("duplicate")),
        ),
    ],
    ["a stale update", 1, () => fork.nativeUpdate.mockResolvedValue(0)],
  ])("reports %s as a version conflict", async (_, version, arrange) => {
    arrange();
    fork.findOne.mockResolvedValue({ version: 5 });
    const note = create();
    Note.restoreVersion(note, version);

    await expect(repository.save(note)).rejects.toMatchObject({
      constructor: VersionConflictException,
      storedVersion: 5,
      attemptedVersion: version,
    });
    expect(publish).not.toHaveBeenCalled();
    expect(note.version).toBe(version);
    expect(note.peekDomainEvents()).toHaveLength(1);
  });

  it("finds a note, or null", async () => {
    fork.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: id.value,
      title: "title",
      content: "",
      createdAt: new Date(0),
      version: 1,
    });

    await expect(repository.findById(id)).resolves.toBeNull();
    await expect(repository.findById(id)).resolves.toMatchObject({
      version: 1,
    });
  });
});
