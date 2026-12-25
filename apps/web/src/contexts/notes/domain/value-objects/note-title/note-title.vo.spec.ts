import { describe, expect, it } from "vitest";
import { NoteTitleValueObject } from "./note-title.vo";

describe("NoteTitleValueObject", () => {
  it("takes from 1 to 120 characters", () => {
    expect(new NoteTitleValueObject("a".repeat(120)).value).toHaveLength(120);
    expect(() => new NoteTitleValueObject("")).toThrow();
    expect(() => new NoteTitleValueObject("a".repeat(121))).toThrow();
  });
});
