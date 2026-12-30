import { Module } from "@nestjs/common";
import { NoteReportRequestHandler } from "./application/commands/note-report-request/note-report-request.handler";
import { NOTE_REPORT_QUEUE_PORT_TOKEN } from "./application/ports/note-report-queue/note-report-queue.port";
import { NoteReportPublisher } from "./infrastructure/messaging/bullmq/note-report/note-report.publisher";
import { NoteReportController } from "./transport/rest/controllers/note-report/note-report.controller";
import { NoteReportRestMapper } from "./transport/rest/mappers/note-report-rest/note-report-rest.mapper";

const COMMAND_HANDLERS = [NoteReportRequestHandler];

const INFRASTRUCTURE_ADAPTERS = [
  { provide: NOTE_REPORT_QUEUE_PORT_TOKEN, useClass: NoteReportPublisher },
];

const REST_CONTROLLERS = [NoteReportController];
const REST_PROVIDERS = [NoteReportRestMapper];

@Module({
  controllers: [...REST_CONTROLLERS],
  providers: [
    ...COMMAND_HANDLERS,
    ...INFRASTRUCTURE_ADAPTERS,
    ...REST_PROVIDERS,
  ],
})
export class NoteReportsModule {}
