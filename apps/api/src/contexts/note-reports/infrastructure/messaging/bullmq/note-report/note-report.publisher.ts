import type { IJobPublisher } from "@jsisques/ddd-kit/application";
import { JOB_PUBLISHER } from "@jsisques/nestjs-kit/jobs";
import { Inject, Injectable } from "@nestjs/common";
import {
  NOTE_REPORT_JOB,
  type NoteReportJobData,
} from "@repo/contracts/note-report";
import type { INoteReportQueuePort } from "@/contexts/note-reports/application/ports/note-report-queue/note-report-queue.port";

@Injectable()
export class NoteReportPublisher implements INoteReportQueuePort {
  constructor(@Inject(JOB_PUBLISHER) private readonly jobs: IJobPublisher) {}

  async enqueue({
    id,
    requestedAt,
  }: {
    id: string;
    requestedAt: Date;
  }): Promise<void> {
    const data: NoteReportJobData = { requestedAt: requestedAt.toISOString() };
    await this.jobs.publish(NOTE_REPORT_JOB, { id, data });
  }
}
