import { describe, expect, it } from "vitest";
import { defineEntity, MikroORM, p } from "@mikro-orm/postgresql";
import { mikroOrmOptions } from "./mikro-orm.options";

const properties = { id: p.uuid().primary() };
const NoteEntity = defineEntity({ name: "NoteEntity", properties });
const OrderLineEntity = defineEntity({ name: "OrderLineEntity", properties });
const OutboxMessageEntity = defineEntity({
  name: "OutboxMessageEntity",
  tableName: "outbox_messages",
  properties,
});

// Through the options that the app and the migrations CLI share.
describe("EntityNamingStrategy", () => {
  const orm = new MikroORM({
    ...mikroOrmOptions("postgres://localhost/unused"),
    entities: [NoteEntity, OrderLineEntity, OutboxMessageEntity],
  });

  it("takes the table from the name of the entity", () => {
    expect(orm.getMetadata(NoteEntity).tableName).toBe("note");
    expect(orm.getMetadata(OrderLineEntity).tableName).toBe("order_line");
  });

  it("respects a written table name", () => {
    expect(orm.getMetadata(OutboxMessageEntity).tableName).toBe(
      "outbox_messages",
    );
  });
});
