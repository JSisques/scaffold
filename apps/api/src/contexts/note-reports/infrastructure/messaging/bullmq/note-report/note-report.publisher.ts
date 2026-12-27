import { Injectable } from "@nestjs/common";
import {
  NOTE_REPORT_JOB,
  type NoteReportJobData,
} from "@repo/contracts/note-report";
import type { INoteReportQueuePort } from "@/contexts/note-reports/application/ports/note-report-queue/note-report-queue.port";
import { JobPublisher } from "@/core/queue/job-publisher";

@Injectable()
export class NoteReportPublisher implements INoteReportQueuePort {
  constructor(private readonly jobs: JobPublisher) {}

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
