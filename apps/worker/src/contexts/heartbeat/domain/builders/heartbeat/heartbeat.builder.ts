import { Builder, type DateValueObject } from "@jsisques/ddd-kit/domain";
import { HeartbeatAggregate } from "@/contexts/heartbeat/domain/aggregates/heartbeat/heartbeat.aggregate";
import type { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";

/** Builds new and stored heartbeats. */
export class HeartbeatBuilder extends Builder<HeartbeatAggregate> {
  private id?: HeartbeatIdValueObject;
  private recordedAt?: DateValueObject;
  private version?: number;

  withId(id: HeartbeatIdValueObject): this {
    this.id = id;
    return this;
  }

  withRecordedAt(recordedAt: DateValueObject): this {
    this.recordedAt = recordedAt;
    return this;
  }

  withVersion(version: number): this {
    this.version = version;
    return this;
  }

  build(): HeartbeatAggregate {
    this.validate();
    return new HeartbeatAggregate({
      id: this.id!,
      recordedAt: this.recordedAt!,
      version: this.version,
    });
  }

  protected requiredFields(): Readonly<Record<string, unknown>> {
    return { id: this.id, recordedAt: this.recordedAt };
  }
}
