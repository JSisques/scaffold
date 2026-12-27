import { describe, expect, it } from "vitest";
import { HeartbeatBuilderFactory } from "@/contexts/heartbeat/domain/builders/heartbeat/heartbeat-builder.factory";
import { HeartbeatMapper } from "./heartbeat.mapper";

const record = {
  id: "2ed6657d-e927-568b-95e1-2665a8aea6a2",
  recordedAt: new Date("2026-01-02T03:04:05.000Z"),
  version: 2,
};

describe("HeartbeatMapper", () => {
  const mapper = new HeartbeatMapper(new HeartbeatBuilderFactory());

  it("takes a record to the aggregate and back", () => {
    expect(mapper.toPersistence(mapper.toDomain(record))).toEqual(record);
  });
});
