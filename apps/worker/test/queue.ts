import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { WORKER_NAME } from "../src/core/worker/worker-name.constants";

/** A queue of the worker as a producer sees it, with its own connection. */
export function openQueue(name: string) {
  const connection = new Redis(process.env["REDIS_URL"]!, {
    maxRetriesPerRequest: null,
  });
  const queue = new Queue(name, { connection, prefix: WORKER_NAME });
  return {
    queue,
    connection,
    /** Removes what the test left in Redis. */
    async remove() {
      await queue.obliterate({ force: true });
      await queue.close();
      connection.disconnect();
    },
  };
}
