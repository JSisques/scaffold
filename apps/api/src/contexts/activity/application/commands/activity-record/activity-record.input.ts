import type { IActivityPrimitives } from "@/contexts/activity/domain/primitives/activity/activity.primitives";

/** `id` is the one of the event that it records. */
export type IActivityRecordInput = Pick<
  IActivityPrimitives,
  "id" | "subjectId" | "occurredAt"
>;
