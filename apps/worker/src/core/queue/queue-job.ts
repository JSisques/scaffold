export interface IQueueJobRun<TData = unknown> {
  /** A UUID, the same each time the job is delivered. */
  id: string;
  data: TData;
}

/**
 * What a queue runs. It may run more than once for the same job, so whatever it
 * writes takes `id` as its own.
 */
export interface IQueueJob<TData = unknown> {
  run(job: IQueueJobRun<TData>): Promise<void>;
}
