import { Migration } from "@mikro-orm/migrations";

/** Written by hand: the generated one dropped the table with its rows. */
export class Migration20261226213630 extends Migration {
  override name = "Migration20261226213630";

  override up(): void | Promise<void> {
    this.addSql(`alter table "notes" rename to "note";`);
    this.addSql(
      `alter table "note" rename constraint "notes_pkey" to "note_pkey";`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "note" rename constraint "note_pkey" to "notes_pkey";`,
    );
    this.addSql(`alter table "note" rename to "notes";`);
  }
}
