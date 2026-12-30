import { MikroORM } from "@mikro-orm/postgresql";
import { Logger } from "@nestjs/common";
import { loadConfig } from "./core/config/load-config";
import { mikroOrmOptions } from "./core/database/mikro-orm.options";

/** Applies the pending migrations. Runs before a new version of the app starts. */
async function migrate(): Promise<void> {
  const orm = await MikroORM.init(
    mikroOrmOptions(loadConfig(process.env).databaseUrl),
  );
  try {
    await orm.migrator.up();
    Logger.log("The database is up to date", "Migrate");
  } finally {
    await orm.close();
  }
}

void migrate();
