import { Migration } from "@mikro-orm/migrations";

export class Migration20261227124258 extends Migration {
  override name = "Migration20261227124258";

  override up(): void | Promise<void> {
    // setup:if notes
    this.addSql(
      `create table "activity" ("id" uuid not null, "subject_id" uuid not null, "occurred_at" timestamptz not null, "version" int not null, primary key ("id"));`,
    );
    // setup:end

    this.addSql(
      `create table "dead_letter_messages" ("id" text not null, "position" bigserial, "event" json not null, "last_error" json not null, "attempts" int not null, "recorded_at" timestamptz not null, primary key ("id"));`,
    );
    this.addSql(
      `alter table "dead_letter_messages" add constraint "dead_letter_messages_position_unique" unique ("position");`,
    );

    this.addSql(
      `create table "inbox_messages" ("id" text not null, "token" text null, "expires_at" timestamptz null, "processed_at" timestamptz null, "value" json null, primary key ("id"));`,
    );

    this.addSql(
      `create table "outbox_messages" ("id" text not null, "position" bigserial, "event" json not null, "appended_at" timestamptz not null, "claimant" text null, "claimed_until" timestamptz null, primary key ("id"));`,
    );
    this.addSql(
      `alter table "outbox_messages" add constraint "outbox_messages_position_unique" unique ("position");`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "activity" cascade;`); // setup:if notes
    this.addSql(`drop table if exists "dead_letter_messages" cascade;`);
    this.addSql(`drop table if exists "inbox_messages" cascade;`);
    this.addSql(`drop table if exists "outbox_messages" cascade;`);
  }
}
