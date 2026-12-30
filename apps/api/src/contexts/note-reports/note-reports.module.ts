import { Module } from "@nestjs/common";
import { NoteReportRequestHandler } from "./application/commands/note-report-request/note-report-request.handler";
import { NOTE_REPORT_QUEUE_PORT_TOKEN } from "./application/ports/note-report-queue/note-report-queue.port";
import { NoteReportPublisher } from "./infrastructure/messaging/bullmq/note-report/note-report.publisher";
import { NoteReportController } from "./transport/rest/controllers/note-report/note-report.controller";
import { NoteReportRestMapper } from "./transport/rest/mappers/note-report-rest/note-report-rest.mapper";

@Module({
  controllers: [NoteReportController],
  providers: [
    NoteReportRequestHandler,
    { provide: NOTE_REPORT_QUEUE_PORT_TOKEN, useClass: NoteReportPublisher },
    NoteReportRestMapper,
  ],
})
export class NoteReportsModule {}
