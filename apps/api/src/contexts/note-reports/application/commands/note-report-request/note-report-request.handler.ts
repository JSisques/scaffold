import type { ICommandHandler, IClock } from "@jsisques/ddd-kit/application";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";
import { Inject } from "@nestjs/common";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import {
  type INoteReportQueuePort,
  NOTE_REPORT_QUEUE_PORT_TOKEN,
} from "@/contexts/note-reports/application/ports/note-report-queue/note-report-queue.port";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { NoteReportRequestCommand } from "./note-report-request.command";
import type { INoteReportRequestResult } from "./note-report-request.result";

/** It saves nothing: a job and a change of the database could fail alone. */
@CommandHandler(NoteReportRequestCommand)
export class NoteReportRequestHandler implements ICommandHandler<NoteReportRequestCommand> {
  constructor(
    @Inject(NOTE_REPORT_QUEUE_PORT_TOKEN)
    private readonly queue: INoteReportQueuePort,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute(): Promise<INoteReportRequestResult> {
    const id = generateUuidV7();
    await this.queue.enqueue({ id, requestedAt: this.clock.now() });
    return { id };
  }
}
