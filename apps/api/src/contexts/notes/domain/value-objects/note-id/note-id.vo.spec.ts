import { describe, expect, it } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import { NoteId } from "./note-id.vo";

describe("NoteId", () => {
  it("accepts a UUID and rejects anything else", () => {
    const value = "01890a5d-ac96-774b-bcce-b302099a8057";

    expect(new NoteId({ value }).value).toBe(value);
    expect(() => new NoteId({ value: "1" })).toThrow(InvalidUuidException);
  });

  it("generates a different id each time", () => {
    const id = NoteId.generate();

    expect(id).toBeInstanceOf(NoteId);
    expect(id.equals(NoteId.generate())).toBe(false);
  });
});
