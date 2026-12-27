import { describe, expect, it } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import { NoteReportIdValueObject } from "./note-report-id.vo";

describe("NoteReportIdValueObject", () => {
  it("accepts a UUID and rejects anything else", () => {
    const value = "01890a5d-ac96-774b-bcce-b302099a8057";

    expect(new NoteReportIdValueObject(value).value).toBe(value);
    expect(() => new NoteReportIdValueObject("1")).toThrow(
      InvalidUuidException,
    );
  });
});
