import type { IWriteRepository } from "@jsisques/ddd-kit/domain";
import type { ActivityAggregate } from "@/contexts/activity/domain/aggregates/activity/activity.aggregate";
import type { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";

export const ACTIVITY_WRITE_REPOSITORY_TOKEN = Symbol(
  "ACTIVITY_WRITE_REPOSITORY_TOKEN",
);

export type IActivityWriteRepository = IWriteRepository<
  ActivityIdValueObject,
  ActivityAggregate
>;
