import { describe, expect, it, vi } from "vitest";
import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { NOTE_REPORT_JOB } from "@repo/contracts/note-report";
import { UnrecoverableError } from "bullmq";
import { NoteReportCreateCommand } from "@/contexts/note-reports/application/commands/note-report-create/note-report-create.command";
import { NoteReportAlreadyExistsException } from "@/contexts/note-reports/domain/exceptions/note-report-already-exists/note-report-already-exists.exception";
import { WORKER_NAME } from "@/core/worker/worker-name.constants";
import { NoteReportConsumer } from "./note-report.consumer";

const id = "01890a5d-ac96-774b-bcce-b302099a8057";
const requestedAt = "2026-01-02T03:04:05.000Z";

describe("NoteReportConsumer", () => {
  const dispatch = vi.fn().mockResolvedValue({ id });
  const consumer = new NoteReportConsumer({
    dispatch,
  } as unknown as ICommandBus);

  it("takes the jobs that the contract sends to this worker", () => {
    expect(NOTE_REPORT_JOB.prefix).toBe(WORKER_NAME);
  });

  it("dispatches the command with the id and the data of the job", async () => {
    await consumer.run({ id, data: { requestedAt } });

    expect(dispatch).toHaveBeenCalledOnce();
    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(NoteReportCreateCommand);
    expect(command.noteReportId.value).toBe(id);
    expect(command.requestedAt.value).toEqual(new Date(requestedAt));
  });

  it("is done when the job already has its report, and fails for the rest", async () => {
    dispatch
      .mockRejectedValueOnce(new NoteReportAlreadyExistsException({ id }))
      .mockRejectedValueOnce(new Error("boom"));
    const job = { id, data: { requestedAt } };

    await expect(consumer.run(job)).resolves.toBeUndefined();
    await expect(consumer.run(job)).rejects.toThrow("boom");
  });

  it.each([undefined, {}, { requestedAt: "yesterday" }, { requestedAt: 1 }])(
    "fails for good, without a command, with the data %j",
    async (data) => {
      dispatch.mockClear();

      await expect(consumer.run({ id, data })).rejects.toThrow(
        UnrecoverableError,
      );
      expect(dispatch).not.toHaveBeenCalled();
    },
  );
});
