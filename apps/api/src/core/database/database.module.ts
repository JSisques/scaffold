import { MikroOrmModule } from "@mikro-orm/nestjs";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";
import { Module } from "@nestjs/common";
import { APP_CONFIG } from "../config/app-config.constants";
import type { IAppConfig } from "../config/load-config";
import { DatabaseHealthIndicator } from "./database.health-indicator";
import { mikroOrmOptions } from "./mikro-orm.options";

/**
 * One MikroORM instance for the app: a request context per HTTP request and
 * closed on shutdown. A context registers its entities with
 * `MikroOrmModule.forFeature`.
 */
@Module({
  imports: [
    MikroOrmModule.forRootAsync({
      driver: PostgreSqlDriver,
      inject: [APP_CONFIG],
      useFactory: (config: IAppConfig) => ({
        ...mikroOrmOptions(config.databaseUrl),
        autoLoadEntities: true,
        // A database that stops answering must fail requests, not hang them.
        // The migrations CLI has no limit.
        driverOptions: {
          connectionTimeoutMillis: 5_000,
          query_timeout: 30_000,
        },
      }),
    }),
  ],
  providers: [DatabaseHealthIndicator],
  exports: [DatabaseHealthIndicator],
})
export class DatabaseModule {}
