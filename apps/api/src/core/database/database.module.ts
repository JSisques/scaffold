import { MikroOrmPersistenceModule } from "@jsisques/nestjs-kit/mikro-orm";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";
import { Module } from "@nestjs/common";
import { APP_CONFIG_TOKEN } from "@/core/config/app-config-token.constants";
import type { IAppConfig } from "@/core/config/load-config";
import { DatabaseHealthIndicator } from "./database.health-indicator";
import { MESSAGING_ENTITIES } from "./messaging-entities.constants";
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
      inject: [APP_CONFIG_TOKEN],
      useFactory: (config: IAppConfig) => ({
        ...mikroOrmOptions(config.databaseUrl),
        // Messaging
        entities: [...MESSAGING_ENTITIES],
        autoLoadEntities: true,
        // A database that stops answering must fail requests, not hang them.
        // The migrations CLI has no limit.
        driverOptions: {
          connectionTimeoutMillis: 5_000,
          // PostgreSQL cancels the statement and frees its locks...
          statement_timeout: 30_000,
          // ...and the client stops waiting if PostgreSQL does not answer.
          query_timeout: 35_000,
        },
      }),
    }),
    MikroOrmPersistenceModule.forRoot(),
  ],
  providers: [DatabaseHealthIndicator],
  exports: [DatabaseHealthIndicator],
})
export class DatabaseModule {}
