import { describe, expect, it, vi } from "vitest";
import type { JobPublisher } from "@/core/queue/job-publisher";
import { NoteReportPublisher } from "./note-report.publisher";

describe("NoteReportPublisher", () => {
  it("publishes the job of the contract with the data of the report", async () => {
    const id = "01890a5d-ac96-774b-bcce-b302099a8057";
    const publish = vi.fn().mockResolvedValue(undefined);
    const publisher = new NoteReportPublisher({
      publish,
    } as unknown as JobPublisher);

    await publisher.enqueue({
      id,
      requestedAt: new Date("2026-01-02T03:04:05.000Z"),
    });

    expect(publish).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        prefix: "worker",
        queue: "note-report",
        name: "note-report",
      }),
      { id, data: { requestedAt: "2026-01-02T03:04:05.000Z" } },
    );
  });
});
