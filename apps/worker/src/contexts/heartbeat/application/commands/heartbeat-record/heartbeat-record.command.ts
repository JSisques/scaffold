import { Command } from "@jsisques/ddd-kit/application";
import { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";
import type { IHeartbeatRecordInput } from "./heartbeat-record.input";
import type { IHeartbeatRecordResult } from "./heartbeat-record.result";

export class HeartbeatRecordCommand extends Command<IHeartbeatRecordResult> {
  // `id` is the one of the command itself.
  readonly heartbeatId: HeartbeatIdValueObject;

  constructor(input: IHeartbeatRecordInput) {
    super();
    this.heartbeatId = new HeartbeatIdValueObject(input.id);
  }
}
