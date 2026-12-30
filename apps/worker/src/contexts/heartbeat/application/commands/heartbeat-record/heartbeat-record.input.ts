import type { IHeartbeatPrimitives } from "@/contexts/heartbeat/domain/primitives/heartbeat/heartbeat.primitives";

/** `id` is the one of the run that records it. */
export type IHeartbeatRecordInput = Pick<IHeartbeatPrimitives, "id">;
