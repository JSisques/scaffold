import { defineEntity, p } from "@mikro-orm/core";

/** The stored shape of a report; the aggregate carries no ORM metadata. */
export const NoteReportEntity = defineEntity({
  name: "NoteReportEntity",
  properties: {
    id: p.uuid().primary(),
    noteCount: p.integer(),
    requestedAt: p.datetime(),
    createdAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});
