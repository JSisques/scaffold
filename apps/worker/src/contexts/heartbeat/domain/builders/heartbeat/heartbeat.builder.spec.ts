import { describe, expect, it } from "vitest";
import {
  DateValueObject,
  FieldIsRequiredException,
} from "@jsisques/ddd-kit/domain";
import { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";
import { HeartbeatBuilder } from "./heartbeat.builder";

const id = new HeartbeatIdValueObject("2ed6657d-e927-568b-95e1-2665a8aea6a2");
const recordedAt = new DateValueObject(new Date("2026-01-02T03:04:05.000Z"));

describe("HeartbeatBuilder", () => {
  it("builds a new heartbeat at version 0", () => {
    const heartbeat = new HeartbeatBuilder()
      .withId(id)
      .withRecordedAt(recordedAt)
      .build();

    expect(heartbeat).toMatchObject({ id, recordedAt, version: 0 });
    expect(heartbeat.toPrimitives()).toEqual({
      id: id.value,
      recordedAt: "2026-01-02T03:04:05.000Z",
    });
  });

  it("builds a stored heartbeat at its version", () => {
    const heartbeat = new HeartbeatBuilder()
      .withId(id)
      .withRecordedAt(recordedAt)
      .withVersion(3)
      .build();

    expect(heartbeat.version).toBe(3);
  });

  it.each([
    ["id", new HeartbeatBuilder().withRecordedAt(recordedAt)],
    ["recordedAt", new HeartbeatBuilder().withId(id)],
  ])("does not build a heartbeat without its %s", (field, builder) => {
    expect(() => builder.build()).toThrow(FieldIsRequiredException);
    expect(() => builder.build()).toThrow(field);
  });
});
