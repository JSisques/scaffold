import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { Inject, Injectable } from "@nestjs/common";
import {
  NOTE_REPORT_JOB,
  type NoteReportJobData,
} from "@repo/contracts/note-report";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import type { INoteReportQueuePort } from "@/contexts/note-reports/application/ports/note-report-queue/note-report-queue.port";
import { QueueUnavailableException } from "@/core/queue/queue-unavailable.exception";
import { REDIS_CONNECTION_TOKEN } from "@/core/queue/redis-connection-token.constants";

@Injectable()
export class NoteReportPublisher implements INoteReportQueuePort {
  private queue?: Queue;

  constructor(
    @Inject(REDIS_CONNECTION_TOKEN) private readonly connection: Redis,
    @Inject(LOGGER) private readonly logger: ILogger,
  ) {}

  async enqueue({
    id,
    requestedAt,
  }: {
    id: string;
    requestedAt: Date;
  }): Promise<void> {
    // Without a connection, BullMQ waits until there is one.
    if (this.connection.status !== "ready") {
      throw new QueueUnavailableException();
    }
    // A queue that BullMQ creates without Redis never works, so it is not
    // created before this, and a failure discards it.
    const queue = (this.queue ??= this.createQueue());
    const data: NoteReportJobData = { requestedAt: requestedAt.toISOString() };
    try {
      await queue.add(NOTE_REPORT_JOB.name, data, {
        jobId: id,
        attempts: 3,
        backoff: { type: "exponential", delay: 1_000 },
      });
    } catch (error) {
      this.log("Job not enqueued", error as Error, { id });
      if (this.queue === queue) {
        this.queue = undefined;
        // It only removes its listeners: the connection is not its own.
        queue.close().catch((closing) => this.log("Queue error", closing));
      }
      throw new QueueUnavailableException();
    }
  }

  private createQueue(): Queue {
    const queue = new Queue(NOTE_REPORT_JOB.queue, {
      connection: this.connection,
      prefix: NOTE_REPORT_JOB.prefix,
    });
    queue.on("error", (error) => this.log("Queue error", error));
    return queue;
  }

  private log(message: string, error: Error, fields = {}): void {
    this.logger.log("warn", message, {
      job: NOTE_REPORT_JOB.name,
      ...fields,
      error: error.message,
    });
  }
}
