import { Criteria } from "@jsisques/ddd-kit/domain";
import type { EntityManager } from "@mikro-orm/postgresql";
import { NoteMapper } from "../../mappers/note/note.mapper";
import { NoteReadMikroOrmRepository } from "./note-read-mikro-orm.repository";

const row = {
  id: "id",
  title: "title",
  content: "",
  createdAt: new Date(0),
  version: 1,
};

describe("NoteReadMikroOrmRepository", () => {
  const fork = { findAndCount: jest.fn(), findOne: jest.fn() };
  const repository = new NoteReadMikroOrmRepository(
    { fork: () => fork } as unknown as EntityManager,
    new NoteMapper(),
  );

  it("sorts by id last so that pages are stable", async () => {
    fork.findAndCount.mockResolvedValue([[row], 3]);

    const result = await repository.findByCriteria(
      new Criteria({
        sorts: [{ field: "title", direction: "desc" }],
        pagination: { page: 2, pageSize: 1 },
      }),
    );

    expect(fork.findAndCount.mock.calls[0]![2]).toEqual({
      orderBy: [{ title: "desc nulls last" }, { id: "asc nulls last" }],
      limit: 1,
      offset: 1,
    });
    expect(result).toMatchObject({ total: 3, page: 2, pageSize: 1 });
    expect(result.items).toEqual([row]);
  });

  it("finds a view model, or null", async () => {
    fork.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(row);

    await expect(repository.findById("id")).resolves.toBeNull();
    await expect(repository.findById("id")).resolves.toEqual(row);
  });
});
