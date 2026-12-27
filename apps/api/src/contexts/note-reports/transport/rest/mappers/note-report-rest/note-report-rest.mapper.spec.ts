import { describe, expect, it } from "vitest";
import { NoteReportRestMapper } from "./note-report-rest.mapper";

describe("NoteReportRestMapper", () => {
  it("gives the id of the result as the id of the job", () => {
    const result = { id: "1", secret: "secret" };

    expect(new NoteReportRestMapper().toRequestedResponse(result)).toEqual({
      jobId: "1",
    });
  });
});
