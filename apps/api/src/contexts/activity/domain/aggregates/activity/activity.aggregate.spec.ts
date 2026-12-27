import { describe, expect, it } from "vitest";
import { DateValueObject, UuidValueObject } from "@jsisques/ddd-kit/domain";
import { ActivityBuilderFactory } from "@/contexts/activity/domain/builders/activity/activity-builder.factory";
import { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";

describe("ActivityAggregate", () => {
  it("gives its primitives and records no event", () => {
    const id = "01890a5d-ac96-774b-bcce-b302099a8057";
    const subjectId = "2ed6657d-e927-568b-95e1-2665a8aea6a2";
    const activity = new ActivityBuilderFactory()
      .create()
      .withId(new ActivityIdValueObject(id))
      .withSubjectId(new UuidValueObject(subjectId))
      .withOccurredAt(new DateValueObject(new Date("2026-01-02T03:04:05.000Z")))
      .build();

    expect(activity.toPrimitives()).toEqual({
      id,
      subjectId,
      occurredAt: "2026-01-02T03:04:05.000Z",
    });
    expect(activity.peekDomainEvents()).toEqual([]);
  });
});
