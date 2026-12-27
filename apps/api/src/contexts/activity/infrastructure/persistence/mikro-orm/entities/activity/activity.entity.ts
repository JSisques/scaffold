import { defineEntity, p } from "@mikro-orm/core";

/** The stored shape of an activity; the aggregate carries no ORM metadata. */
export const ActivityEntity = defineEntity({
  name: "ActivityEntity",
  properties: {
    id: p.uuid().primary(),
    subjectId: p.uuid(),
    occurredAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});
