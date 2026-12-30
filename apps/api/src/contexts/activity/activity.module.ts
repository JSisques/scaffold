import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { ActivityRecordHandler } from "./application/commands/activity-record/activity-record.handler";
import { AssertActivityNotExistsService } from "./application/services/write/assert-activity-not-exists/assert-activity-not-exists.service";
import {
  ACTIVITY_BUILDER_FACTORY_TOKEN,
  ActivityBuilderFactory,
} from "./domain/builders/activity/activity-builder.factory";
import { ACTIVITY_WRITE_REPOSITORY_TOKEN } from "./domain/repositories/activity-write/activity-write.repository";
import { ActivityEntity } from "./infrastructure/persistence/mikro-orm/entities/activity/activity.entity";
import { ActivityMapper } from "./infrastructure/persistence/mikro-orm/mappers/activity/activity.mapper";
import { ActivityWriteMikroOrmRepository } from "./infrastructure/persistence/mikro-orm/repositories/activity-write-mikro-orm/activity-write-mikro-orm.repository";
import { NoteCreatedConsumer } from "./transport/bullmq/consumers/note-created/note-created.consumer";

const COMMAND_HANDLERS = [ActivityRecordHandler];

const APPLICATION_SERVICES = [AssertActivityNotExistsService];

const DOMAIN_BUILDERS = [
  { provide: ACTIVITY_BUILDER_FACTORY_TOKEN, useClass: ActivityBuilderFactory },
];

const INFRASTRUCTURE_ENTITIES = [ActivityEntity];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const INFRASTRUCTURE_MAPPERS = [ActivityMapper];

const INFRASTRUCTURE_REPOSITORIES = [
  {
    provide: ACTIVITY_WRITE_REPOSITORY_TOKEN,
    useClass: ActivityWriteMikroOrmRepository,
  },
];

const BULLMQ_PROVIDERS = [NoteCreatedConsumer];

@Module({
  imports: [...INFRASTRUCTURE_MODULES],
  providers: [
    ...COMMAND_HANDLERS,
    ...APPLICATION_SERVICES,
    ...DOMAIN_BUILDERS,
    ...INFRASTRUCTURE_MAPPERS,
    ...INFRASTRUCTURE_REPOSITORIES,
    ...BULLMQ_PROVIDERS,
  ],
})
export class ActivityModule {}
