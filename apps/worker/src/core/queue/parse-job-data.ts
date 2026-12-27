import { UnrecoverableError } from "bullmq";

/** The data of a job comes from outside the app: a retry would not fix it. */
export function parseJobData<T>(
  schema: { parse(data: unknown): T },
  data: unknown,
): T {
  try {
    return schema.parse(data);
  } catch (error) {
    throw new UnrecoverableError((error as Error).message);
  }
}
