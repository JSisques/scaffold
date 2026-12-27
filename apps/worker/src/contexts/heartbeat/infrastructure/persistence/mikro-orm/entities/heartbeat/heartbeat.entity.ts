import { defineEntity, p } from "@mikro-orm/core";

/** The stored shape of a heartbeat; the aggregate carries no ORM metadata. */
export const HeartbeatEntity = defineEntity({
  name: "HeartbeatEntity",
  properties: {
    id: p.uuid().primary(),
    recordedAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});
