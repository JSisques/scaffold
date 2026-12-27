import { describe, expect, it, vi } from "vitest";
import type { ICommandHandler } from "@jsisques/ddd-kit/application";
import { UuidValueObject } from "@jsisques/ddd-kit/domain";
import { FixedClock } from "@jsisques/ddd-kit/infrastructure";
import { NoteReportRequestCommand } from "./note-report-request.command";
import { NoteReportRequestHandler } from "./note-report-request.handler";

describe("NoteReportRequestHandler", () => {
  const now = new Date("2026-01-02T03:04:05.000Z");
  const enqueue = vi.fn().mockResolvedValue(undefined);
  const handler: ICommandHandler<NoteReportRequestCommand> =
    new NoteReportRequestHandler({ enqueue }, new FixedClock(now));

  it("enqueues a new UUID v7, dated by the clock, and returns it", async () => {
    const { id } = await handler.execute(new NoteReportRequestCommand());
    const other = await handler.execute(new NoteReportRequestCommand());

    expect(new UuidValueObject(id, { version: 7 }).value).toBe(id);
    expect(other.id).not.toBe(id);
    expect(enqueue).toHaveBeenNthCalledWith(1, { id, requestedAt: now });
  });

  it("fails when the job cannot be enqueued", async () => {
    enqueue.mockRejectedValueOnce(new Error("down"));

    await expect(
      handler.execute(new NoteReportRequestCommand()),
    ).rejects.toThrow("down");
  });
});
