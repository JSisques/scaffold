import { runMigrations } from "@jsisques/nestjs-kit/mikro-orm";
import { loadConfig } from "./core/config/load-config";
import { mikroOrmOptions } from "./core/database/mikro-orm.options";

// Applies the pending migrations. Runs before a new version of the app starts.
void runMigrations(mikroOrmOptions(loadConfig(process.env).databaseUrl));
