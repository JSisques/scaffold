import {
  AggregateRoot,
  type DateValueObject,
  type UuidValueObject,
} from "@jsisques/ddd-kit/domain";
import type { IActivityPrimitives } from "@/contexts/activity/domain/primitives/activity/activity.primitives";
import type { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";

export interface IActivityProps {
  id: ActivityIdValueObject;
  subjectId: UuidValueObject;
  occurredAt: DateValueObject;
  version?: number;
}

/** Something that happened to a subject, such as the creation of a note. */
export class ActivityAggregate extends AggregateRoot<ActivityIdValueObject> {
  readonly subjectId: UuidValueObject;
  readonly occurredAt: DateValueObject;

  /** Only `ActivityBuilder` calls it. */
  constructor(props: IActivityProps) {
    super(props.id, props.version);
    this.subjectId = props.subjectId;
    this.occurredAt = props.occurredAt;
  }

  toPrimitives(): IActivityPrimitives {
    return {
      id: this.id.value,
      subjectId: this.subjectId.value,
      occurredAt: this.occurredAt.toPrimitives(),
    };
  }
}
