import { describe, expect, it } from "vitest";
import { ActivityBuilderFactory } from "@/contexts/activity/domain/builders/activity/activity-builder.factory";
import { ActivityMapper } from "./activity.mapper";

const record = {
  id: "01890a5d-ac96-774b-bcce-b302099a8057",
  subjectId: "2ed6657d-e927-568b-95e1-2665a8aea6a2",
  occurredAt: new Date("2026-01-02T03:04:05.000Z"),
  version: 2,
};

describe("ActivityMapper", () => {
  const mapper = new ActivityMapper(new ActivityBuilderFactory());

  it("takes a record to the aggregate and back", () => {
    expect(mapper.toPersistence(mapper.toDomain(record))).toEqual(record);
  });
});
