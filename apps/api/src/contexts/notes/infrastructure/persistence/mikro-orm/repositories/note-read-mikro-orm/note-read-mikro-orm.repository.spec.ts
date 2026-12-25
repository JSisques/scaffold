import { describe, expect, it, vi } from "vitest";
import type { EntityManager } from "@mikro-orm/postgresql";
import { NoteBuilderFactory } from "@/contexts/notes/domain/builders/note/note-builder.factory";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteEntity } from "@/contexts/notes/infrastructure/persistence/mikro-orm/entities/note/note.entity";
import { NoteMapper } from "@/contexts/notes/infrastructure/persistence/mikro-orm/mappers/note/note.mapper";
import { NoteReadMikroOrmRepository } from "./note-read-mikro-orm.repository";

const id = "01890a5d-ac96-774b-bcce-b302099a8057";
const row = {
  id,
  title: "title",
  content: "",
  createdAt: new Date(0),
  version: 1,
};

describe("NoteReadMikroOrmRepository", () => {
  const findOne = vi.fn();
  const fork = {
    findOne,
    getMetadata: () => ({ get: () => ({ primaryKeys: ["id"] }) }),
  };
  const em = {
    isInTransaction: () => false,
    fork: () => fork,
  } as unknown as EntityManager;
  const repository = new NoteReadMikroOrmRepository(
    em,
    new NoteMapper(new NoteBuilderFactory()),
  );

  it("finds the view model of a stored note, or null", async () => {
    findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, toPOJO: () => row });

    await expect(
      repository.findById(new NoteIdValueObject(id)),
    ).resolves.toBeNull();
    const found = await repository.findById(new NoteIdValueObject(id));

    expect(found).toBeInstanceOf(NoteViewModel);
    expect(found).toEqual(row);
    expect(findOne.mock.calls[0]!.slice(0, 2)).toEqual([NoteEntity, { id }]);
  });
});
