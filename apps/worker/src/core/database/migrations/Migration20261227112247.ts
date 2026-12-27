import { Migration } from "@mikro-orm/migrations";

export class Migration20261227112247 extends Migration {
  override name = "Migration20261227112247";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "heartbeat" ("id" uuid not null, "recorded_at" timestamptz not null, "version" int not null, primary key ("id"));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "heartbeat" cascade;`);
  }
}
