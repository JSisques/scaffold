import { describe, expect, it } from "vitest";
import { NoteContentValueObject } from "./note-content.vo";

describe("NoteContentValueObject", () => {
  it("takes up to 10000 characters", () => {
    expect(new NoteContentValueObject("").value).toBe("");
    expect(new NoteContentValueObject("a".repeat(10_000)).value).toHaveLength(
      10_000,
    );
    expect(() => new NoteContentValueObject("a".repeat(10_001))).toThrow();
  });
});
