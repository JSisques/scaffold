import type { ICommandHandler } from "@jsisques/ddd-kit/application";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import { AssertActivityNotExistsService } from "@/contexts/activity/application/services/write/assert-activity-not-exists/assert-activity-not-exists.service";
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
    private readonly assertActivityNotExists: AssertActivityNotExistsService,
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
    await this.assertActivityNotExists.execute(activityId);
    await this.activities.save(
      this.builders
        .create()
        .withId(activityId)
        .withSubjectId(subjectId)
        .withOccurredAt(occurredAt)
        .build(),
    );
    return { id: activityId.value };
  }
}
