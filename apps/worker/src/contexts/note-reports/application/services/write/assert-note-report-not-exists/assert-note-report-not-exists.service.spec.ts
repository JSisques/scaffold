import { describe, expect, it, vi } from "vitest";
import { NoteReportAlreadyExistsException } from "@/contexts/note-reports/domain/exceptions/note-report-already-exists/note-report-already-exists.exception";
import { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";
import { AssertNoteReportNotExistsService } from "./assert-note-report-not-exists.service";

describe("AssertNoteReportNotExistsService", () => {
  const id = new NoteReportIdValueObject(
    "01890a5d-ac96-774b-bcce-b302099a8057",
  );
  const findById = vi.fn();
  const service = new AssertNoteReportNotExistsService({
    findById,
    save: vi.fn(),
    delete: vi.fn(),
  });

  it("accepts an id with no report", async () => {
    findById.mockResolvedValue(null);

    await expect(service.execute(id)).resolves.toBeUndefined();
    expect(findById).toHaveBeenCalledWith(id);
  });

  it("rejects the id of a stored report", async () => {
    findById.mockResolvedValue({ id });

    await expect(service.execute(id)).rejects.toThrow(
      NoteReportAlreadyExistsException,
    );
  });
});
