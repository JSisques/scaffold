import { Migration } from "@mikro-orm/migrations";

export class Migration20261223103011 extends Migration {
  override name = "Migration20261223103011";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "notes" ("id" uuid not null, "title" varchar(120) not null, "content" text not null, "created_at" timestamptz not null, "version" int not null, primary key ("id"));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "notes" cascade;`);
  }
}
