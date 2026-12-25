import { describe, expect, it } from "vitest";
import { InvalidStringException } from "@jsisques/ddd-kit/domain";
import { NoteContentValueObject } from "./note-content.vo";

describe("NoteContentValueObject", () => {
  it.each(["", "a\nb", "a".repeat(10_000)])("accepts up to 10000", (value) => {
    expect(new NoteContentValueObject(value).value).toBe(value);
  });

  it.each(["a".repeat(10_001), "a\0b"])("rejects %j", (value) => {
    expect(() => new NoteContentValueObject(value)).toThrow(
      InvalidStringException,
    );
  });
});
