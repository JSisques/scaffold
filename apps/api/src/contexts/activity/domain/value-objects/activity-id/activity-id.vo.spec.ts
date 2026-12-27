import { describe, expect, it } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import { ActivityIdValueObject } from "./activity-id.vo";

describe("ActivityIdValueObject", () => {
  it("accepts a UUID and rejects anything else", () => {
    const value = "01890a5d-ac96-774b-bcce-b302099a8057";

    expect(new ActivityIdValueObject(value).value).toBe(value);
    expect(() => new ActivityIdValueObject("1")).toThrow(InvalidUuidException);
  });
});
