import { AggregateRoot, type DateValueObject } from "@jsisques/ddd-kit/domain";
import type { IHeartbeatPrimitives } from "@/contexts/heartbeat/domain/primitives/heartbeat/heartbeat.primitives";
import type { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";

export interface IHeartbeatProps {
  id: HeartbeatIdValueObject;
  recordedAt: DateValueObject;
  version?: number;
}

export class HeartbeatAggregate extends AggregateRoot<HeartbeatIdValueObject> {
  readonly recordedAt: DateValueObject;

  /** Only `HeartbeatBuilder` calls it. */
  constructor(props: IHeartbeatProps) {
    super(props.id, props.version);
    this.recordedAt = props.recordedAt;
  }

  toPrimitives(): IHeartbeatPrimitives {
    return {
      id: this.id.value,
      recordedAt: this.recordedAt.toPrimitives(),
    };
  }
}
