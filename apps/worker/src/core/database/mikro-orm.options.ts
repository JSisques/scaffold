import { EntityNamingStrategy } from "@jsisques/nestjs-kit/mikro-orm";
import { Migrator } from "@mikro-orm/migrations";
import { defineConfig } from "@mikro-orm/postgresql";
import { WORKER_NAME } from "@/core/worker/worker-name.constants";

/** The options that the app, `migrate.ts` and the migrations CLI share. */
export function mikroOrmOptions(clientUrl: string) {
  return defineConfig({
    clientUrl,
    extensions: [Migrator],
    namingStrategy: EntityNamingStrategy,
    // The base app has no entities until a context adds one.
    discovery: { warnWhenNoEntities: false },
    metadataCache: { enabled: false },
    // `path` holds the compiled migrations, `pathTs` the sources and snapshot.
    migrations: {
      path: "dist/core/database/migrations",
      pathTs: "src/core/database/migrations",
      // Each app of the database has its own history and snapshot.
      tableName: `${WORKER_NAME}_migrations`,
      snapshotName: `.snapshot-${WORKER_NAME}`,
      // After `migration:up` MikroORM would rewrite the snapshot from the whole
      // database, tables of the other apps included, and the next migration
      // would drop them.
      snapshotOnMigrate: false,
    },
  });
}
