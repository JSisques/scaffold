import { describe, expect, it } from "vitest";
import {
  DateValueObject,
  FieldIsRequiredException,
  NumberValueObject,
} from "@jsisques/ddd-kit/domain";
import { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";
import { NoteReportBuilder } from "./note-report.builder";

const id = new NoteReportIdValueObject("01890a5d-ac96-774b-bcce-b302099a8057");
const noteCount = new NumberValueObject(0);
const requestedAt = new DateValueObject(new Date("2026-01-02T03:04:05.000Z"));
const createdAt = new DateValueObject(new Date("2026-01-02T03:04:06.000Z"));

describe("NoteReportBuilder", () => {
  const complete = () =>
    new NoteReportBuilder()
      .withId(id)
      .withNoteCount(noteCount)
      .withRequestedAt(requestedAt)
      .withCreatedAt(createdAt);

  it("builds a new report at version 0", () => {
    expect(complete().build()).toMatchObject({
      id,
      noteCount,
      requestedAt,
      createdAt,
      version: 0,
    });
  });

  it("builds a stored report at its version", () => {
    expect(complete().withVersion(3).build().version).toBe(3);
  });

  it.each([
    [
      "id",
      new NoteReportBuilder()
        .withNoteCount(noteCount)
        .withRequestedAt(requestedAt)
        .withCreatedAt(createdAt),
    ],
    [
      "noteCount",
      new NoteReportBuilder()
        .withId(id)
        .withRequestedAt(requestedAt)
        .withCreatedAt(createdAt),
    ],
    [
      "requestedAt",
      new NoteReportBuilder()
        .withId(id)
        .withNoteCount(noteCount)
        .withCreatedAt(createdAt),
    ],
    [
      "createdAt",
      new NoteReportBuilder()
        .withId(id)
        .withNoteCount(noteCount)
        .withRequestedAt(requestedAt),
    ],
  ])("does not build a report without its %s", (field, builder) => {
    expect(() => builder.build()).toThrow(FieldIsRequiredException);
    expect(() => builder.build()).toThrow(field);
  });
});
