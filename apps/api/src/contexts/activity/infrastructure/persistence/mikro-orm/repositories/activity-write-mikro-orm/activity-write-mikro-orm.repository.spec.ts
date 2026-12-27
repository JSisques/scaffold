import { describe, expect, it, vi } from "vitest";
import type { IEventBus } from "@jsisques/ddd-kit/application";
import type { MikroOrmUnitOfWork } from "@jsisques/nestjs-kit/mikro-orm";
import type { EntityManager } from "@mikro-orm/postgresql";
import { ActivityAggregate } from "@/contexts/activity/domain/aggregates/activity/activity.aggregate";
import { ActivityBuilderFactory } from "@/contexts/activity/domain/builders/activity/activity-builder.factory";
import { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";
import { ActivityEntity } from "@/contexts/activity/infrastructure/persistence/mikro-orm/entities/activity/activity.entity";
import { ActivityMapper } from "@/contexts/activity/infrastructure/persistence/mikro-orm/mappers/activity/activity.mapper";
import { ActivityWriteMikroOrmRepository } from "./activity-write-mikro-orm.repository";

const id = "01890a5d-ac96-774b-bcce-b302099a8057";
const row = {
  id,
  subjectId: "2ed6657d-e927-568b-95e1-2665a8aea6a2",
  occurredAt: new Date(0),
  version: 1,
};

// Saving is proven by test/messaging.
describe("ActivityWriteMikroOrmRepository", () => {
  const findOne = vi.fn();
  const fork = {
    findOne,
    getMetadata: () => ({ get: () => ({ primaryKeys: ["id"] }) }),
  };
  const em = {
    isInTransaction: () => false,
    fork: () => fork,
  } as unknown as EntityManager;
  const repository = new ActivityWriteMikroOrmRepository(
    em,
    new ActivityMapper(new ActivityBuilderFactory()),
    {} as MikroOrmUnitOfWork,
    {} as IEventBus,
  );

  it("finds a stored activity at its version, or null", async () => {
    findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, toPOJO: () => row });

    await expect(
      repository.findById(new ActivityIdValueObject(id)),
    ).resolves.toBe(null);
    const found = await repository.findById(new ActivityIdValueObject(id));

    expect(found).toBeInstanceOf(ActivityAggregate);
    expect(found).toMatchObject({ version: 1 });
    expect(findOne.mock.calls[0]!.slice(0, 2)).toEqual([
      ActivityEntity,
      { id },
    ]);
  });
});
