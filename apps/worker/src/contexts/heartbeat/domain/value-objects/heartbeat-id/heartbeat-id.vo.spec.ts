import { describe, expect, it } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import { HeartbeatIdValueObject } from "./heartbeat-id.vo";

describe("HeartbeatIdValueObject", () => {
  it("accepts a UUID and rejects anything else", () => {
    const value = "2ed6657d-e927-568b-95e1-2665a8aea6a2";

    expect(new HeartbeatIdValueObject(value).value).toBe(value);
    expect(() => new HeartbeatIdValueObject("1")).toThrow(InvalidUuidException);
  });
});
