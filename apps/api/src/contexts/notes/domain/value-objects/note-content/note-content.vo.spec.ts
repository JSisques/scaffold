import { describe, expect, it } from "vitest";
import { InvalidStringException } from "@jsisques/ddd-kit/domain";
import { NoteContent } from "./note-content.vo";

describe("NoteContent", () => {
  it.each(["", "a".repeat(10_000)])("accepts up to 10000", (value) => {
    expect(new NoteContent({ value }).value).toBe(value);
  });

  it("rejects 10001 characters", () => {
    expect(() => new NoteContent({ value: "a".repeat(10_001) })).toThrow(
      InvalidStringException,
    );
  });
});
