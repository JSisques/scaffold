import { describe, expect, it, vi } from "vitest";
import type { IEventBus } from "@jsisques/ddd-kit/application";
import type { MikroOrmUnitOfWork } from "@jsisques/nestjs-kit/mikro-orm";
import type { EntityManager } from "@mikro-orm/postgresql";
import { HeartbeatAggregate } from "@/contexts/heartbeat/domain/aggregates/heartbeat/heartbeat.aggregate";
import { HeartbeatBuilderFactory } from "@/contexts/heartbeat/domain/builders/heartbeat/heartbeat-builder.factory";
import { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";
import { HeartbeatEntity } from "@/contexts/heartbeat/infrastructure/persistence/mikro-orm/entities/heartbeat/heartbeat.entity";
import { HeartbeatMapper } from "@/contexts/heartbeat/infrastructure/persistence/mikro-orm/mappers/heartbeat/heartbeat.mapper";
import { HeartbeatWriteMikroOrmRepository } from "./heartbeat-write-mikro-orm.repository";

const id = "2ed6657d-e927-568b-95e1-2665a8aea6a2";
const row = { id, recordedAt: new Date(0), version: 1 };

// Saving is proven by test/heartbeat.
describe("HeartbeatWriteMikroOrmRepository", () => {
  const findOne = vi.fn();
  const fork = {
    findOne,
    getMetadata: () => ({ get: () => ({ primaryKeys: ["id"] }) }),
  };
  const em = {
    isInTransaction: () => false,
    fork: () => fork,
  } as unknown as EntityManager;
  const repository = new HeartbeatWriteMikroOrmRepository(
    em,
    new HeartbeatMapper(new HeartbeatBuilderFactory()),
    {} as MikroOrmUnitOfWork,
    {} as IEventBus,
  );

  it("finds a stored heartbeat at its version, or null", async () => {
    findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, toPOJO: () => row });

    await expect(
      repository.findById(new HeartbeatIdValueObject(id)),
    ).resolves.toBe(null);
    const found = await repository.findById(new HeartbeatIdValueObject(id));

    expect(found).toBeInstanceOf(HeartbeatAggregate);
    expect(found).toMatchObject({ version: 1 });
    expect(findOne.mock.calls[0]!.slice(0, 2)).toEqual([
      HeartbeatEntity,
      { id },
    ]);
  });
});
