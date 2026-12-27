import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { Inject, Injectable } from "@nestjs/common";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { JOB_RETRIES } from "./job-retries.constants";
import { QueueUnavailableException } from "./queue-unavailable.exception";
import { REDIS_CONNECTION_TOKEN } from "./redis-connection-token.constants";

/** Where a job goes: the queue of the worker that takes it, and its name. */
export interface IJobTarget {
  prefix: string;
  queue: string;
  name: string;
}

/** Enqueues jobs, and fails when it cannot confirm that one is in its queue. */
@Injectable()
export class JobPublisher {
  private readonly queues = new Map<string, Queue>();

  constructor(
    @Inject(REDIS_CONNECTION_TOKEN) private readonly connection: Redis,
    @Inject(LOGGER) private readonly logger: ILogger,
  ) {}

  async publish(
    { prefix, queue: queueName, name }: IJobTarget,
    { id, data }: { id: string; data: unknown },
  ): Promise<void> {
    // Without a connection, BullMQ waits until there is one.
    if (this.connection.status !== "ready") {
      throw new QueueUnavailableException();
    }
    // A queue that BullMQ creates without Redis never works, so it is not
    // created before this, and a failure discards it.
    const key = `${prefix}:${queueName}`;
    let queue = this.queues.get(key);
    if (!queue) {
      queue = this.createQueue(prefix, queueName);
      this.queues.set(key, queue);
    }
    try {
      await queue.add(name, data, { jobId: id, ...JOB_RETRIES });
    } catch (error) {
      this.log("Job not enqueued", error as Error, { job: name, id });
      if (this.queues.get(key) === queue) {
        this.queues.delete(key);
        // It only removes its listeners: the connection is not its own.
        queue
          .close()
          .catch((closing) =>
            this.log("Queue error", closing, { queue: queueName }),
          );
      }
      throw new QueueUnavailableException();
    }
  }

  private createQueue(prefix: string, name: string): Queue {
    const queue = new Queue(name, { connection: this.connection, prefix });
    queue.on("error", (error) =>
      this.log("Queue error", error, { queue: name }),
    );
    return queue;
  }

  private log(message: string, error: Error, fields: object): void {
    this.logger.log("warn", message, { ...fields, error: error.message });
  }
}
