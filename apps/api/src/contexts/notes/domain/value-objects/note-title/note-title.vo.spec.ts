import { describe, expect, it } from "vitest";
import { InvalidStringException } from "@jsisques/ddd-kit/domain";
import { NoteTitleValueObject } from "./note-title.vo";

describe("NoteTitleValueObject", () => {
  it.each(["a", "a".repeat(120)])("accepts 1 to 120 characters", (value) => {
    expect(new NoteTitleValueObject(value).value).toBe(value);
  });

  it.each(["", "a".repeat(121), "a\0b"])("rejects %j", (value) => {
    expect(() => new NoteTitleValueObject(value)).toThrow(
      InvalidStringException,
    );
  });
});
