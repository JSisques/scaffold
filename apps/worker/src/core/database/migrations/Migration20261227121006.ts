import { Migration } from "@mikro-orm/migrations";

export class Migration20261227121006 extends Migration {
  override name = "Migration20261227121006";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "note_report" ("id" uuid not null, "note_count" int not null, "requested_at" timestamptz not null, "created_at" timestamptz not null, "version" int not null, primary key ("id"));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "note_report" cascade;`);
  }
}
