import { describe, expect, it } from "vitest";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";
import { HeartbeatBuilderFactory } from "@/contexts/heartbeat/domain/builders/heartbeat/heartbeat-builder.factory";

describe("HeartbeatAggregate", () => {
  it("gives its primitives and records no event", () => {
    const id = "2ed6657d-e927-568b-95e1-2665a8aea6a2";
    const heartbeat = new HeartbeatBuilderFactory()
      .create()
      .withId(new HeartbeatIdValueObject(id))
      .withRecordedAt(new DateValueObject(new Date("2026-01-02T03:04:05.000Z")))
      .build();

    expect(heartbeat.toPrimitives()).toEqual({
      id,
      recordedAt: "2026-01-02T03:04:05.000Z",
    });
    expect(heartbeat.peekDomainEvents()).toEqual([]);
  });
});
