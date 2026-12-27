import {
  Builder,
  type DateValueObject,
  type UuidValueObject,
} from "@jsisques/ddd-kit/domain";
import { ActivityAggregate } from "@/contexts/activity/domain/aggregates/activity/activity.aggregate";
import type { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";

/** Builds new and stored activities. */
export class ActivityBuilder extends Builder<ActivityAggregate> {
  private id?: ActivityIdValueObject;
  private subjectId?: UuidValueObject;
  private occurredAt?: DateValueObject;
  private version?: number;

  withId(id: ActivityIdValueObject): this {
    this.id = id;
    return this;
  }

  withSubjectId(subjectId: UuidValueObject): this {
    this.subjectId = subjectId;
    return this;
  }

  withOccurredAt(occurredAt: DateValueObject): this {
    this.occurredAt = occurredAt;
    return this;
  }

  withVersion(version: number): this {
    this.version = version;
    return this;
  }

  build(): ActivityAggregate {
    this.validate();
    return new ActivityAggregate({
      id: this.id!,
      subjectId: this.subjectId!,
      occurredAt: this.occurredAt!,
      version: this.version,
    });
  }

  protected requiredFields(): Readonly<Record<string, unknown>> {
    return {
      id: this.id,
      subjectId: this.subjectId,
      occurredAt: this.occurredAt,
    };
  }
}
