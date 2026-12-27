import type { ICommandHandler } from "@jsisques/ddd-kit/application";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import {
  ACTIVITY_BUILDER_FACTORY_TOKEN,
  type IActivityBuilderFactory,
} from "@/contexts/activity/domain/builders/activity/activity-builder.factory";
import {
  ACTIVITY_WRITE_REPOSITORY_TOKEN,
  type IActivityWriteRepository,
} from "@/contexts/activity/domain/repositories/activity-write/activity-write.repository";
import { ActivityRecordCommand } from "./activity-record.command";
import type { IActivityRecordResult } from "./activity-record.result";

@CommandHandler(ActivityRecordCommand)
export class ActivityRecordHandler implements ICommandHandler<ActivityRecordCommand> {
  constructor(
    @Inject(ACTIVITY_WRITE_REPOSITORY_TOKEN)
    private readonly activities: IActivityWriteRepository,
    @Inject(ACTIVITY_BUILDER_FACTORY_TOKEN)
    private readonly builders: IActivityBuilderFactory,
  ) {}

  async execute({
    activityId,
    subjectId,
    occurredAt,
  }: ActivityRecordCommand): Promise<IActivityRecordResult> {
    // An event delivered again finds what it wrote.
    if (!(await this.activities.findById(activityId))) {
      await this.activities.save(
        this.builders
          .create()
          .withId(activityId)
          .withSubjectId(subjectId)
          .withOccurredAt(occurredAt)
          .build(),
      );
    }
    return { id: activityId.value };
  }
}
