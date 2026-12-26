import { Migrator } from "@mikro-orm/migrations";
import { defineConfig } from "@mikro-orm/postgresql";
import { EntityNamingStrategy } from "./entity-naming-strategy";

/** The options the app and the migrations CLI share. */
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
    },
  });
}
