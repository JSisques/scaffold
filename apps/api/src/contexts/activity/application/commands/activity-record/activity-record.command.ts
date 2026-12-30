import { Command } from "@jsisques/ddd-kit/application";
import { DateValueObject, UuidValueObject } from "@jsisques/ddd-kit/domain";
import { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";
import type { IActivityRecordInput } from "./activity-record.input";
import type { IActivityRecordResult } from "./activity-record.result";

export class ActivityRecordCommand extends Command<IActivityRecordResult> {
  // `id` is the one of the command itself.
  readonly activityId: ActivityIdValueObject;
  readonly subjectId: UuidValueObject;
  readonly occurredAt: DateValueObject;

  constructor(input: IActivityRecordInput) {
    super();
    this.activityId = new ActivityIdValueObject(input.id);
    this.subjectId = new UuidValueObject(input.subjectId);
    this.occurredAt = new DateValueObject(new Date(input.occurredAt));
  }
}
