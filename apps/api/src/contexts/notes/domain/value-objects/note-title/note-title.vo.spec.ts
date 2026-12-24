import { describe, expect, it } from "vitest";
import { InvalidStringException } from "@jsisques/ddd-kit/domain";
import { NoteTitle } from "./note-title.vo";

describe("NoteTitle", () => {
  it.each(["a", "a".repeat(120)])("accepts 1 to 120 characters", (value) => {
    expect(new NoteTitle({ value }).value).toBe(value);
  });

  it.each(["", "a".repeat(121)])("rejects %j", (value) => {
    expect(() => new NoteTitle({ value })).toThrow(InvalidStringException);
  });
});
