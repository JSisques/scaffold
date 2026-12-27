import { describe, expect, it } from "vitest";
import { DateValueObject, NumberValueObject } from "@jsisques/ddd-kit/domain";
import { NoteReportBuilderFactory } from "@/contexts/note-reports/domain/builders/note-report/note-report-builder.factory";
import { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";

describe("NoteReportAggregate", () => {
  it("gives its primitives and records no event", () => {
    const id = "01890a5d-ac96-774b-bcce-b302099a8057";
    const report = new NoteReportBuilderFactory()
      .create()
      .withId(new NoteReportIdValueObject(id))
      .withNoteCount(new NumberValueObject(3))
      .withRequestedAt(
        new DateValueObject(new Date("2026-01-02T03:04:05.000Z")),
      )
      .withCreatedAt(new DateValueObject(new Date("2026-01-02T03:04:06.000Z")))
      .build();

    expect(report.toPrimitives()).toEqual({
      id,
      noteCount: 3,
      requestedAt: "2026-01-02T03:04:05.000Z",
      createdAt: "2026-01-02T03:04:06.000Z",
    });
    expect(report.peekDomainEvents()).toEqual([]);
  });
});
