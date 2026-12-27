import { describe, expect, it } from "vitest";
import { NoteReportBuilderFactory } from "@/contexts/note-reports/domain/builders/note-report/note-report-builder.factory";
import { NoteReportMapper } from "./note-report.mapper";

const record = {
  id: "01890a5d-ac96-774b-bcce-b302099a8057",
  noteCount: 3,
  requestedAt: new Date("2026-01-02T03:04:05.000Z"),
  createdAt: new Date("2026-01-02T03:04:06.000Z"),
  version: 2,
};

describe("NoteReportMapper", () => {
  const mapper = new NoteReportMapper(new NoteReportBuilderFactory());

  it("takes a record to the aggregate and back", () => {
    expect(mapper.toPersistence(mapper.toDomain(record))).toEqual(record);
  });
});
