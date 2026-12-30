import { setTimeout as sleep } from "node:timers/promises";
import { type ILogger, runWithMessage } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";
import { DiscoveryService } from "@nestjs/core";
import { type Job, Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { runInJobSpan } from "@/core/tracing/run-in-job-span";
import { WORKER_NAME } from "@/core/worker/worker-name.constants";
import { jobUuid } from "./job-uuid";
import type { IQueueJob } from "./queue-job";
import { type IQueueJobOptions, QueueJob } from "./queue-job.decorator";
import { REDIS_CONNECTION_TOKEN } from "./redis-connection-token.constants";

/** Runs the providers marked with `@QueueJob`, each one with its own worker. */
@Injectable()
export class QueueJobRunner implements OnModuleDestroy {
  private readonly queues: Queue[] = [];
  private readonly workers: Worker[] = [];
  private readonly running = new Set<Promise<void>>();
  private closing = false;

  constructor(
    private readonly discovery: DiscoveryService,
    @Inject(REDIS_CONNECTION_TOKEN) private readonly connection: Redis,
    @Inject(LOGGER) private readonly logger: ILogger,
  ) {}

  /** Waits for Redis, so call it once the app answers its health checks. */
  async start(): Promise<void> {
    const jobs = this.findJobs();
    try {
      for (const [options, job] of jobs.values()) {
        await this.startJob(options, job);
      }
    } catch (error) {
      // A shutdown closes the connection that `start` was waiting for.
      if (!this.closing) throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.closing = true;
    // Workers first: they wait for their running jobs.
    const closed = Promise.all(this.workers.map((worker) => worker.close()));
    await Promise.allSettled(this.running);
    // They also wait to tell Redis, which never ends while it is down or does not
    // answer. Such a job is delivered again.
    if (this.connection.status !== "ready") this.connection.disconnect();
    await Promise.race([
      closed.then(() => Promise.all(this.queues.map((queue) => queue.close()))),
      sleep(5_000, undefined, { ref: false }),
    ]);
    this.connection.disconnect();
  }

  private findJobs(): Map<string, [IQueueJobOptions, IQueueJob]> {
    const jobs = new Map<string, [IQueueJobOptions, IQueueJob]>();
    const providers = this.discovery.getProviders({
      metadataKey: QueueJob.KEY,
    });
    for (const provider of providers) {
      const options = this.discovery.getMetadataByDecorator(
        QueueJob,
        provider,
      )!;
      if (jobs.has(options.queue)) {
        throw new Error(`Two jobs for the queue "${options.queue}"`);
      }
      jobs.set(options.queue, [options, provider.instance as IQueueJob]);
    }
    return jobs;
  }

  private async startJob(
    { queue: name, schedule, concurrency = 1 }: IQueueJobOptions,
    job: IQueueJob,
  ): Promise<void> {
    const options = { connection: this.connection, prefix: WORKER_NAME };
    if (schedule) {
      const queue = new Queue(name, options);
      queue.on("error", (error) => this.logError(name, error));
      this.queues.push(queue);
      // Stored in Redis, so a slow run does not overlap in any replica.
      await queue.setGlobalConcurrency(1);
      await queue.upsertJobScheduler(name, schedule, {
        name,
        opts: { attempts: 3, backoff: { type: "exponential", delay: 1_000 } },
      });
    }
    if (this.closing) return;
    const processor = (bullJob: Job) => {
      const running = runInJobSpan(name, bullJob.opts.telemetry?.metadata, () =>
        this.run(name, job, bullJob),
      );
      this.running.add(running);
      return running.finally(() => this.running.delete(running));
    };
    const worker = new Worker(name, processor, {
      ...options,
      concurrency,
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 1_000 },
    });
    worker.on("error", (error) => this.logError(name, error));
    // Its replica stopped in the middle, so nothing else logs it.
    worker.on("stalled", (jobId) =>
      this.logger.log("warn", "Job stalled", {
        job: name,
        id: jobUuid(name, jobId),
      }),
    );
    this.workers.push(worker);
  }

  private async run(queue: string, job: IQueueJob, run: Job): Promise<void> {
    const id = jobUuid(queue, run.id!);
    const attempt = run.attemptsMade + 1;
    const context = {
      correlationId: id,
      causationId: null,
      userId: null,
      tenantId: null,
    };
    await runWithMessage({ context, messageId: id }, async () => {
      const startedAt = performance.now();
      const fields = () => ({
        job: queue,
        id,
        attempt,
        durationMs: Math.round(performance.now() - startedAt),
      });
      try {
        await job.run({ id, data: run.data });
      } catch (error) {
        this.logger.log("error", "Job failed", {
          ...fields(),
          error: (error as Error).message,
        });
        throw error;
      }
      this.logger.log("info", "Job completed", fields());
    });
  }

  private logError(queue: string, error: Error): void {
    this.logger.log("warn", "Queue error", {
      job: queue,
      error: error.message,
    });
  }
}
