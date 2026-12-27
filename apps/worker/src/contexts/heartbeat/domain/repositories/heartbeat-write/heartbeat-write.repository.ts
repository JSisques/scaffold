import type { IWriteRepository } from "@jsisques/ddd-kit/domain";
import type { HeartbeatAggregate } from "@/contexts/heartbeat/domain/aggregates/heartbeat/heartbeat.aggregate";
import type { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";

export const HEARTBEAT_WRITE_REPOSITORY_TOKEN = Symbol(
  "HEARTBEAT_WRITE_REPOSITORY_TOKEN",
);

export type IHeartbeatWriteRepository = IWriteRepository<
  HeartbeatIdValueObject,
  HeartbeatAggregate
>;
