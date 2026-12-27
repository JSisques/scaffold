import { UnderscoreNamingStrategy } from "@mikro-orm/core";

/** Takes the table from the entity: `OrderLineEntity` gives `order_line`. */
export class EntityNamingStrategy extends UnderscoreNamingStrategy {
  /** A written `tableName` wins: the entities of nestjs-kit have one. */
  override classToTableName(entityName: string, tableName?: string): string {
    return (
      tableName ?? super.classToTableName(entityName.replace(/Entity$/, ""))
    );
  }
}
