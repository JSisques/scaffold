import { DiscoveryService } from "@nestjs/core";

export interface IQueueJobOptions {
  queue: string;
  /** A cron pattern, for the jobs that no one else enqueues. */
  schedule?: { pattern: string; tz?: string };
  /** Jobs of the queue that each replica runs at once; 1 by default. */
  concurrency?: number;
}

/** Marks the `IQueueJob` that runs the jobs of a queue. */
export const QueueJob = DiscoveryService.createDecorator<IQueueJobOptions>();
