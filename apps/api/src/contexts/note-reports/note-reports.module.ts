import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { Module } from "@nestjs/common";
import { QueueUnavailableException } from "@/core/queue/queue-unavailable.exception";
import { QueueModule } from "@/core/queue/queue.module";
import { NoteReportRequestHandler } from "./application/commands/note-report-request/note-report-request.handler";
import { NOTE_REPORT_QUEUE_PORT_TOKEN } from "./application/ports/note-report-queue/note-report-queue.port";
import { NoteReportPublisher } from "./infrastructure/messaging/bullmq/note-report/note-report.publisher";
import { NoteReportController } from "./transport/rest/controllers/note-report/note-report.controller";
import { NoteReportRestMapper } from "./transport/rest/mappers/note-report-rest/note-report-rest.mapper";

@Module({
  imports: [
    QueueModule,
    HttpErrorsModule.forFeature({ [QueueUnavailableException.CODE]: 503 }),
  ],
  controllers: [NoteReportController],
  providers: [
    NoteReportRequestHandler,
    { provide: NOTE_REPORT_QUEUE_PORT_TOKEN, useClass: NoteReportPublisher },
    NoteReportRestMapper,
  ],
})
export class NoteReportsModule {}
