import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { NoteReportCreateHandler } from "./application/commands/note-report-create/note-report-create.handler";
import { NOTE_COUNTER_PORT_TOKEN } from "./application/ports/note-counter/note-counter.port";
import { AssertNoteReportNotExistsService } from "./application/services/write/assert-note-report-not-exists/assert-note-report-not-exists.service";
import {
  NOTE_REPORT_BUILDER_FACTORY_TOKEN,
  NoteReportBuilderFactory,
} from "./domain/builders/note-report/note-report-builder.factory";
import { NOTE_REPORT_WRITE_REPOSITORY_TOKEN } from "./domain/repositories/note-report-write/note-report-write.repository";
import { NoteReportEntity } from "./infrastructure/persistence/mikro-orm/entities/note-report/note-report.entity";
import { NoteEntity } from "./infrastructure/persistence/mikro-orm/entities/note/note.entity";
import { NoteReportMapper } from "./infrastructure/persistence/mikro-orm/mappers/note-report/note-report.mapper";
import { NoteReadMikroOrmRepository } from "./infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { NoteReportWriteMikroOrmRepository } from "./infrastructure/persistence/mikro-orm/repositories/note-report-write-mikro-orm/note-report-write-mikro-orm.repository";
import { NoteReportConsumer } from "./transport/bullmq/consumers/note-report/note-report.consumer";

const COMMAND_HANDLERS = [NoteReportCreateHandler];

const APPLICATION_SERVICES = [AssertNoteReportNotExistsService];

const DOMAIN_BUILDERS = [
  {
    provide: NOTE_REPORT_BUILDER_FACTORY_TOKEN,
    useClass: NoteReportBuilderFactory,
  },
];

const INFRASTRUCTURE_ENTITIES = [NoteEntity, NoteReportEntity];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const INFRASTRUCTURE_MAPPERS = [NoteReportMapper];

const INFRASTRUCTURE_REPOSITORIES = [
  {
    provide: NOTE_REPORT_WRITE_REPOSITORY_TOKEN,
    useClass: NoteReportWriteMikroOrmRepository,
  },
  { provide: NOTE_COUNTER_PORT_TOKEN, useClass: NoteReadMikroOrmRepository },
];

const BULLMQ_PROVIDERS = [NoteReportConsumer];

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
export class NoteReportsModule {}
