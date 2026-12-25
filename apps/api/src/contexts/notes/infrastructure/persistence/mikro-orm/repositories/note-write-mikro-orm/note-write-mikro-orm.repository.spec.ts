import { describe, expect, it, vi } from "vitest";
import type { IEventBus } from "@jsisques/ddd-kit/application";
import type { MikroOrmUnitOfWork } from "@jsisques/nestjs-kit/mikro-orm";
import type { EntityManager } from "@mikro-orm/postgresql";
import { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import { NoteBuilderFactory } from "@/contexts/notes/domain/builders/note/note-builder.factory";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteEntity } from "@/contexts/notes/infrastructure/persistence/mikro-orm/entities/note/note.entity";
import { NoteMapper } from "@/contexts/notes/infrastructure/persistence/mikro-orm/mappers/note/note.mapper";
import { NoteWriteMikroOrmRepository } from "./note-write-mikro-orm.repository";

const id = "01890a5d-ac96-774b-bcce-b302099a8057";
const row = {
  id,
  title: "title",
  content: "",
  createdAt: new Date(0),
  version: 1,
};

// Saving and its version races are proven by test/notes-persistence.
describe("NoteWriteMikroOrmRepository", () => {
  const findOne = vi.fn();
  const fork = {
    findOne,
    getMetadata: () => ({ get: () => ({ primaryKeys: ["id"] }) }),
  };
  const em = {
    isInTransaction: () => false,
    fork: () => fork,
  } as unknown as EntityManager;
  const repository = new NoteWriteMikroOrmRepository(
    em,
    new NoteMapper(new NoteBuilderFactory()),
    {} as MikroOrmUnitOfWork,
    {} as IEventBus,
  );

  it("finds a stored note at its version, or null", async () => {
    findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, toPOJO: () => row });

    await expect(repository.findById(new NoteIdValueObject(id))).resolves.toBe(
      null,
    );
    const found = await repository.findById(new NoteIdValueObject(id));

    expect(found).toBeInstanceOf(NoteAggregate);
    expect(found).toMatchObject({ version: 1 });
    expect(findOne.mock.calls[0]!.slice(0, 2)).toEqual([NoteEntity, { id }]);
  });
});
