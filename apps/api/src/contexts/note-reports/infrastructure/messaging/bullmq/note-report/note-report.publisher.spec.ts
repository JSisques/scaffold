import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ILogger } from "@jsisques/ddd-kit/application";
import type { Redis } from "ioredis";
import { QueueUnavailableException } from "@/core/queue/queue-unavailable.exception";
import { NoteReportPublisher } from "./note-report.publisher";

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
const job = { id, requestedAt: new Date("2026-01-02T03:04:05.000Z") };

describe("NoteReportPublisher", () => {
  const log = vi.fn();
  const connection = { status: "ready" };
  let publisher: NoteReportPublisher;

  beforeEach(() => {
    vi.resetAllMocks();
    add.mockResolvedValue({});
    close.mockResolvedValue(undefined);
    connection.status = "ready";
    publisher = new NoteReportPublisher(
      connection as unknown as Redis,
      { log } as unknown as ILogger,
    );
  });

  it("adds the job of the contract to the queue of the worker", async () => {
    await publisher.enqueue(job);
    await publisher.enqueue(job);

    expect(created).toHaveBeenCalledExactlyOnceWith("note-report", {
      connection,
      prefix: "worker",
    });
    expect(add).toHaveBeenCalledWith(
      "note-report",
      { requestedAt: "2026-01-02T03:04:05.000Z" },
      {
        jobId: id,
        attempts: 3,
        backoff: { type: "exponential", delay: 1_000 },
      },
    );
  });

  // A queue created without Redis never works, and a command would wait.
  it.each(["connecting", "connect", "reconnecting", "end"])(
    "fails at once, without a queue, when the connection is %s",
    async (status) => {
      connection.status = status;

      await expect(publisher.enqueue(job)).rejects.toThrow(
        QueueUnavailableException,
      );
      expect(created).not.toHaveBeenCalled();
      expect(add).not.toHaveBeenCalled();
    },
  );

  it("creates the queue again after a failure", async () => {
    add.mockRejectedValueOnce(new Error("Command timed out"));

    await expect(publisher.enqueue(job)).rejects.toThrow(
      QueueUnavailableException,
    );
    expect(close).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith("warn", "Job not enqueued", {
      job: "note-report",
      id,
      error: "Command timed out",
    });

    await publisher.enqueue(job);
    expect(created).toHaveBeenCalledTimes(2);
  });
});
