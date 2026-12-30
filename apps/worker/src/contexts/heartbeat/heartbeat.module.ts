import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { HeartbeatRecordHandler } from "./application/commands/heartbeat-record/heartbeat-record.handler";
import { AssertHeartbeatNotExistsService } from "./application/services/write/assert-heartbeat-not-exists/assert-heartbeat-not-exists.service";
import {
  HEARTBEAT_BUILDER_FACTORY_TOKEN,
  HeartbeatBuilderFactory,
} from "./domain/builders/heartbeat/heartbeat-builder.factory";
import { HEARTBEAT_WRITE_REPOSITORY_TOKEN } from "./domain/repositories/heartbeat-write/heartbeat-write.repository";
import { HeartbeatEntity } from "./infrastructure/persistence/mikro-orm/entities/heartbeat/heartbeat.entity";
import { HeartbeatMapper } from "./infrastructure/persistence/mikro-orm/mappers/heartbeat/heartbeat.mapper";
import { HeartbeatWriteMikroOrmRepository } from "./infrastructure/persistence/mikro-orm/repositories/heartbeat-write-mikro-orm/heartbeat-write-mikro-orm.repository";
import { HeartbeatRecordJob } from "./transport/cron/jobs/heartbeat-record/heartbeat-record.job";

const COMMAND_HANDLERS = [HeartbeatRecordHandler];

const APPLICATION_SERVICES = [AssertHeartbeatNotExistsService];

const DOMAIN_BUILDERS = [
  {
    provide: HEARTBEAT_BUILDER_FACTORY_TOKEN,
    useClass: HeartbeatBuilderFactory,
  },
];

const INFRASTRUCTURE_ENTITIES = [HeartbeatEntity];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const INFRASTRUCTURE_MAPPERS = [HeartbeatMapper];

const INFRASTRUCTURE_REPOSITORIES = [
  {
    provide: HEARTBEAT_WRITE_REPOSITORY_TOKEN,
    useClass: HeartbeatWriteMikroOrmRepository,
  },
];

const CRON_PROVIDERS = [HeartbeatRecordJob];

@Module({
  imports: [...INFRASTRUCTURE_MODULES],
  providers: [
    ...COMMAND_HANDLERS,
    ...APPLICATION_SERVICES,
    ...DOMAIN_BUILDERS,
    ...INFRASTRUCTURE_MAPPERS,
    ...INFRASTRUCTURE_REPOSITORIES,
    ...CRON_PROVIDERS,
  ],
})
export class HeartbeatModule {}
