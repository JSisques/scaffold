import { beforeEach, describe, expect, it } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import type { ActivityAggregate } from "@/contexts/activity/domain/aggregates/activity/activity.aggregate";
import { ActivityBuilderFactory } from "@/contexts/activity/domain/builders/activity/activity-builder.factory";
import { ActivityRecordCommand } from "./activity-record.command";
import { ActivityRecordHandler } from "./activity-record.handler";

const input = {
  id: "01890a5d-ac96-774b-bcce-b302099a8057",
  subjectId: "2ed6657d-e927-568b-95e1-2665a8aea6a2",
  occurredAt: new Date("2026-01-02T03:04:05.000Z"),
};

describe("ActivityRecordHandler", () => {
  const saved: ActivityAggregate[] = [];
  const handler = new ActivityRecordHandler(
    {
      save: async (activity: ActivityAggregate) => {
        saved.push(activity);
      },
      findById: async (wanted) =>
        saved.find((activity) => activity.id.equals(wanted)) ?? null,
    },
    new ActivityBuilderFactory(),
  );

  beforeEach(() => {
    saved.length = 0;
  });

  it("saves the activity", async () => {
    const result = await handler.execute(new ActivityRecordCommand(input));

    expect(result).toEqual({ id: input.id });
    expect(saved).toHaveLength(1);
    expect(saved[0]!.toPrimitives()).toEqual({
      id: input.id,
      subjectId: input.subjectId,
      occurredAt: "2026-01-02T03:04:05.000Z",
    });
  });

  it("saves nothing when it already has the activity", async () => {
    await handler.execute(new ActivityRecordCommand(input));

    await expect(
      handler.execute(new ActivityRecordCommand(input)),
    ).resolves.toEqual({ id: input.id });
    expect(saved).toHaveLength(1);
  });

  it.each(["id", "subjectId"])("has no command for an invalid %s", (field) => {
    expect(() => new ActivityRecordCommand({ ...input, [field]: "1" })).toThrow(
      InvalidUuidException,
    );
  });
});
