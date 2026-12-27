import { Inject, Injectable } from "@nestjs/common";
import { ActivityAlreadyExistsException } from "@/contexts/activity/domain/exceptions/activity-already-exists/activity-already-exists.exception";
import {
  type IActivityWriteRepository,
  ACTIVITY_WRITE_REPOSITORY_TOKEN,
} from "@/contexts/activity/domain/repositories/activity-write/activity-write.repository";
import type { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";

@Injectable()
export class AssertActivityNotExistsService {
  constructor(
    @Inject(ACTIVITY_WRITE_REPOSITORY_TOKEN)
    private readonly activities: IActivityWriteRepository,
  ) {}

  async execute(id: ActivityIdValueObject): Promise<void> {
    if (await this.activities.findById(id)) {
      throw new ActivityAlreadyExistsException({ id: id.value });
    }
  }
}
