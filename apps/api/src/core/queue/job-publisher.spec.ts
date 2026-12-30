import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ILogger } from "@jsisques/ddd-kit/application";
import { context, propagation } from "@opentelemetry/api";
import type { Redis } from "ioredis";
import { JobPublisher } from "./job-publisher";
import { QueueUnavailableException } from "./queue-unavailable.exception";

const { add, close, created } = vi.hoisted(() => ({
  add: vi.fn(),
  close: vi.fn(),
  created: vi.fn(),
}));

vi.mock("bullmq", () => ({
  Queue: class {
    add = add;
    close = close;
    on = vi.fn();
    constructor(name: string, options: { prefix: string }) {
      created(name, options);
    }
  },
}));

const id = "01890a5d-ac96-774b-bcce-b302099a8057";
const target = { prefix: "worker", queue: "example", name: "example-job" };
const job = { id, data: { some: "data" } };

describe("JobPublisher", () => {
  const log = vi.fn();
  const connection = { status: "ready" };
  let publisher: JobPublisher;

  beforeEach(() => {
    vi.resetAllMocks();
    add.mockResolvedValue({});
    close.mockResolvedValue(undefined);
    connection.status = "ready";
    publisher = new JobPublisher(
      connection as unknown as Redis,
      { log } as unknown as ILogger,
    );
  });

  it("adds the job with its id and retries to the queue of the prefix", async () => {
    await publisher.publish(target, job);

    expect(created).toHaveBeenCalledExactlyOnceWith("example", {
      connection,
      prefix: "worker",
    });
    expect(add).toHaveBeenCalledExactlyOnceWith(
      "example-job",
      { some: "data" },
      {
        jobId: id,
        attempts: 3,
        backoff: { type: "exponential", delay: 1_000 },
      },
    );
  });

  it("sends the trace of the request with the job, without its baggage", async () => {
    const active = propagation.setBaggage(
      context.active(),
      propagation.createBaggage({ user: { value: "s3cret" } }),
    );
    vi.spyOn(context, "active").mockReturnValue(active);
    vi.spyOn(propagation, "inject").mockImplementation((from, carrier) => {
      Object.assign(carrier as object, {
        traceparent: "00-trace-span-01",
        ...(propagation.getBaggage(from) && { baggage: "user=s3cret" }),
      });
    });

    await publisher.publish(target, job);
    vi.restoreAllMocks();

    expect(add).toHaveBeenCalledExactlyOnceWith(
      "example-job",
      { some: "data" },
      expect.objectContaining({
        jobId: id,
        telemetry: { metadata: '{"traceparent":"00-trace-span-01"}' },
      }),
    );
  });

  it("creates one queue for each prefix and queue, and reuses it", async () => {
    await publisher.publish(target, job);
    await publisher.publish({ ...target, queue: "other" }, job);
    await publisher.publish({ ...target, prefix: "mailer" }, job);
    await publisher.publish(target, job);

    expect(created.mock.calls).toEqual([
      ["example", { connection, prefix: "worker" }],
      ["other", { connection, prefix: "worker" }],
      ["example", { connection, prefix: "mailer" }],
    ]);
    expect(add).toHaveBeenCalledTimes(4);
  });

  // A queue created without Redis never works, and a command would wait.
  it.each(["connecting", "connect", "reconnecting", "end"])(
    "fails at once, without a queue, when the connection is %s",
    async (status) => {
      connection.status = status;

      await expect(publisher.publish(target, job)).rejects.toThrow(
        QueueUnavailableException,
      );
      expect(created).not.toHaveBeenCalled();
      expect(add).not.toHaveBeenCalled();
    },
  );

  it("creates the queue again after a failure", async () => {
    add.mockRejectedValueOnce(new Error("Command timed out"));

    await expect(publisher.publish(target, job)).rejects.toThrow(
      QueueUnavailableException,
    );
    expect(close).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith("warn", "Job not enqueued", {
      job: "example-job",
      id,
      error: "Command timed out",
    });

    await publisher.publish(target, job);
    expect(created).toHaveBeenCalledTimes(2);
  });
});
