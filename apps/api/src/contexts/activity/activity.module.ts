import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { ActivityRecordHandler } from "./application/commands/activity-record/activity-record.handler";
import {
  ACTIVITY_BUILDER_FACTORY_TOKEN,
  ActivityBuilderFactory,
} from "./domain/builders/activity/activity-builder.factory";
import { ACTIVITY_WRITE_REPOSITORY_TOKEN } from "./domain/repositories/activity-write/activity-write.repository";
import { ActivityEntity } from "./infrastructure/persistence/mikro-orm/entities/activity/activity.entity";
import { ActivityMapper } from "./infrastructure/persistence/mikro-orm/mappers/activity/activity.mapper";
import { ActivityWriteMikroOrmRepository } from "./infrastructure/persistence/mikro-orm/repositories/activity-write-mikro-orm/activity-write-mikro-orm.repository";
import { NoteCreatedConsumer } from "./transport/bullmq/consumers/note-created/note-created.consumer";

@Module({
  imports: [MikroOrmModule.forFeature([ActivityEntity])],
  providers: [
    ActivityRecordHandler,
    {
      provide: ACTIVITY_BUILDER_FACTORY_TOKEN,
      useClass: ActivityBuilderFactory,
    },
    ActivityMapper,
    {
      provide: ACTIVITY_WRITE_REPOSITORY_TOKEN,
      useClass: ActivityWriteMikroOrmRepository,
    },
    // BullMQ
    NoteCreatedConsumer,
  ],
})
export class ActivityModule {}
