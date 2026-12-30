import { beforeEach, describe, expect, it } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import { FixedClock } from "@jsisques/ddd-kit/infrastructure";
import type { HeartbeatAggregate } from "@/contexts/heartbeat/domain/aggregates/heartbeat/heartbeat.aggregate";
import { AssertHeartbeatNotExistsService } from "@/contexts/heartbeat/application/services/write/assert-heartbeat-not-exists/assert-heartbeat-not-exists.service";
import { HeartbeatBuilderFactory } from "@/contexts/heartbeat/domain/builders/heartbeat/heartbeat-builder.factory";
import { HeartbeatAlreadyExistsException } from "@/contexts/heartbeat/domain/exceptions/heartbeat-already-exists/heartbeat-already-exists.exception";
import type { IHeartbeatWriteRepository } from "@/contexts/heartbeat/domain/repositories/heartbeat-write/heartbeat-write.repository";
import { HeartbeatRecordCommand } from "./heartbeat-record.command";
import { HeartbeatRecordHandler } from "./heartbeat-record.handler";

const id = "2ed6657d-e927-568b-95e1-2665a8aea6a2";

describe("HeartbeatRecordHandler", () => {
  const saved: HeartbeatAggregate[] = [];
  const now = new Date("2026-01-02T03:04:05.000Z");
  const repository: IHeartbeatWriteRepository = {
    save: async (heartbeat) => {
      saved.push(heartbeat);
    },
    findById: async (wanted) =>
      saved.find((heartbeat) => heartbeat.id.equals(wanted)) ?? null,
    delete: async () => undefined,
  };
  const handler = new HeartbeatRecordHandler(
    new AssertHeartbeatNotExistsService(repository),
    repository,
    new HeartbeatBuilderFactory(),
    new FixedClock(now),
  );

  beforeEach(() => {
    saved.length = 0;
  });

  it("saves a heartbeat with the id of the run, dated by the clock", async () => {
    const result = await handler.execute(new HeartbeatRecordCommand({ id }));

    expect(result).toEqual({ id });
    expect(saved).toHaveLength(1);
    expect(saved[0]!.id.value).toBe(id);
    expect(saved[0]!.recordedAt.value).toEqual(now);
  });

  it("rejects a run that already has its row, and saves nothing", async () => {
    await handler.execute(new HeartbeatRecordCommand({ id }));

    await expect(
      handler.execute(new HeartbeatRecordCommand({ id })),
    ).rejects.toThrow(HeartbeatAlreadyExistsException);
    expect(saved).toHaveLength(1);
  });

  it("has no command for an invalid id", () => {
    expect(() => new HeartbeatRecordCommand({ id: "1" })).toThrow(
      InvalidUuidException,
    );
  });
});
