import { describe, expect, it, vi } from "vitest";
import type { IEventBus } from "@jsisques/ddd-kit/application";
import type { MikroOrmUnitOfWork } from "@jsisques/nestjs-kit/mikro-orm";
import type { EntityManager } from "@mikro-orm/postgresql";
import { NoteReportAggregate } from "@/contexts/note-reports/domain/aggregates/note-report/note-report.aggregate";
import { NoteReportBuilderFactory } from "@/contexts/note-reports/domain/builders/note-report/note-report-builder.factory";
import { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";
import { NoteReportEntity } from "@/contexts/note-reports/infrastructure/persistence/mikro-orm/entities/note-report/note-report.entity";
import { NoteReportMapper } from "@/contexts/note-reports/infrastructure/persistence/mikro-orm/mappers/note-report/note-report.mapper";
import { NoteReportWriteMikroOrmRepository } from "./note-report-write-mikro-orm.repository";

const id = "01890a5d-ac96-774b-bcce-b302099a8057";
const row = {
  id,
  noteCount: 1,
  requestedAt: new Date(0),
  createdAt: new Date(0),
  version: 1,
};

// Saving is proven by the end-to-end test of the api.
describe("NoteReportWriteMikroOrmRepository", () => {
  const findOne = vi.fn();
  const fork = {
    findOne,
    getMetadata: () => ({ get: () => ({ primaryKeys: ["id"] }) }),
  };
  const em = {
    isInTransaction: () => false,
    fork: () => fork,
  } as unknown as EntityManager;
  const repository = new NoteReportWriteMikroOrmRepository(
    em,
    new NoteReportMapper(new NoteReportBuilderFactory()),
    {} as MikroOrmUnitOfWork,
    {} as IEventBus,
  );

  it("finds a stored report at its version, or null", async () => {
    findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, toPOJO: () => row });

    await expect(
      repository.findById(new NoteReportIdValueObject(id)),
    ).resolves.toBe(null);
    const found = await repository.findById(new NoteReportIdValueObject(id));

    expect(found).toBeInstanceOf(NoteReportAggregate);
    expect(found).toMatchObject({ version: 1 });
    expect(findOne.mock.calls[0]!.slice(0, 2)).toEqual([
      NoteReportEntity,
      { id },
    ]);
  });
});
