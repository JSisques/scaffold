import { describe, expect, it } from "vitest";
import { UuidValueObject } from "@jsisques/ddd-kit/domain";
import { jobUuid } from "./job-uuid";

describe("jobUuid", () => {
  it("keeps an id that is a UUID already", () => {
    const id = "01890a5d-ac96-774b-bcce-b302099a8057";

    expect(jobUuid("queue", id)).toBe(id);
  });

  it("derives the same version 8 UUID from the queue and the id", () => {
    const id = jobUuid("queue", "repeat:queue:1");

    expect(new UuidValueObject(id, { version: 8 }).value).toBe(id);
    expect(jobUuid("queue", "repeat:queue:1")).toBe(id);
    expect(jobUuid("other", "repeat:queue:1")).not.toBe(id);
    expect(jobUuid("queue", "repeat:queue:2")).not.toBe(id);
  });
});
