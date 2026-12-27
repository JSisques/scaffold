import { beforeEach, describe, expect, it } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import { FixedClock } from "@jsisques/ddd-kit/infrastructure";
import type { HeartbeatAggregate } from "@/contexts/heartbeat/domain/aggregates/heartbeat/heartbeat.aggregate";
import { HeartbeatBuilderFactory } from "@/contexts/heartbeat/domain/builders/heartbeat/heartbeat-builder.factory";
import { HeartbeatRecordCommand } from "./heartbeat-record.command";
import { HeartbeatRecordHandler } from "./heartbeat-record.handler";

const id = "2ed6657d-e927-568b-95e1-2665a8aea6a2";

describe("HeartbeatRecordHandler", () => {
  const saved: HeartbeatAggregate[] = [];
  const now = new Date("2026-01-02T03:04:05.000Z");
  const handler = new HeartbeatRecordHandler(
    {
      save: async (heartbeat: HeartbeatAggregate) => {
        saved.push(heartbeat);
      },
      findById: async (wanted) =>
        saved.find((heartbeat) => heartbeat.id.equals(wanted)) ?? null,
    },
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

  it("saves nothing when the run already has its row", async () => {
    await handler.execute(new HeartbeatRecordCommand({ id }));

    await expect(
      handler.execute(new HeartbeatRecordCommand({ id })),
    ).resolves.toEqual({ id });
    expect(saved).toHaveLength(1);
  });

  it("has no command for an invalid id", () => {
    expect(() => new HeartbeatRecordCommand({ id: "1" })).toThrow(
      InvalidUuidException,
    );
  });
});
