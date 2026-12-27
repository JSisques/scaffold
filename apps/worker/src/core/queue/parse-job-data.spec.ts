import { describe, expect, it } from "vitest";
import { UnrecoverableError } from "bullmq";
import { parseJobData } from "./parse-job-data";

const schema = {
  parse(data: unknown): number {
    if (typeof data !== "number") throw new Error("not a number");
    return data;
  },
};

describe("parseJobData", () => {
  it("gives what the schema reads", () => {
    expect(parseJobData(schema, 1)).toBe(1);
  });

  // BullMQ does not retry this error.
  it("fails the job for good when the data does not match", () => {
    expect(() => parseJobData(schema, "1")).toThrow(UnrecoverableError);
    expect(() => parseJobData(schema, "1")).toThrow("not a number");
  });
});
