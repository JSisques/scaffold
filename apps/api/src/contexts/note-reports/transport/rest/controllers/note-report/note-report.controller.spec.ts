import { describe, expect, it, vi } from "vitest";
import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { NoteReportRequestCommand } from "@/contexts/note-reports/application/commands/note-report-request/note-report-request.command";
import { NoteReportRestMapper } from "@/contexts/note-reports/transport/rest/mappers/note-report-rest/note-report-rest.mapper";
import { NoteReportController } from "./note-report.controller";

describe("NoteReportController", () => {
  it("dispatches the command and answers the id of the job", async () => {
    const dispatch = vi.fn().mockResolvedValue({ id: "1" });
    const controller = new NoteReportController(
      { dispatch } as unknown as ICommandBus,
      new NoteReportRestMapper(),
    );

    await expect(controller.request()).resolves.toEqual({ jobId: "1" });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(
      expect.any(NoteReportRequestCommand),
    );
  });
});
