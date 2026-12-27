import { describe, expect, it } from "vitest";
import {
  DateValueObject,
  FieldIsRequiredException,
  UuidValueObject,
} from "@jsisques/ddd-kit/domain";
import { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";
import { ActivityBuilder } from "./activity.builder";

const id = new ActivityIdValueObject("01890a5d-ac96-774b-bcce-b302099a8057");
const subjectId = new UuidValueObject("2ed6657d-e927-568b-95e1-2665a8aea6a2");
const occurredAt = new DateValueObject(new Date("2026-01-02T03:04:05.000Z"));

describe("ActivityBuilder", () => {
  const filled = () =>
    new ActivityBuilder()
      .withId(id)
      .withSubjectId(subjectId)
      .withOccurredAt(occurredAt);

  it("builds a new activity at version 0 and a stored one at its version", () => {
    expect(filled().build()).toMatchObject({
      id,
      subjectId,
      occurredAt,
      version: 0,
    });
    expect(filled().withVersion(3).build().version).toBe(3);
  });

  it.each([
    [
      "id",
      new ActivityBuilder().withSubjectId(subjectId).withOccurredAt(occurredAt),
    ],
    ["subjectId", new ActivityBuilder().withId(id).withOccurredAt(occurredAt)],
    ["occurredAt", new ActivityBuilder().withId(id).withSubjectId(subjectId)],
  ])("does not build an activity without its %s", (field, builder) => {
    expect(() => builder.build()).toThrow(FieldIsRequiredException);
    expect(() => builder.build()).toThrow(field);
  });
});
