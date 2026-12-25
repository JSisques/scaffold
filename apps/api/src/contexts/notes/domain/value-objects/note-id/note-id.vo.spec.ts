import { describe, expect, it } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import { NoteIdValueObject } from "./note-id.vo";

describe("NoteIdValueObject", () => {
  it("accepts a UUID and rejects anything else", () => {
    const value = "01890a5d-ac96-774b-bcce-b302099a8057";

    expect(new NoteIdValueObject(value).value).toBe(value);
    expect(() => new NoteIdValueObject("1")).toThrow(InvalidUuidException);
  });

  it("generates a different id each time", () => {
    const id = NoteIdValueObject.generate();

    expect(id).toBeInstanceOf(NoteIdValueObject);
    expect(id.equals(NoteIdValueObject.generate())).toBe(false);
  });
});
