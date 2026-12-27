import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import { FixedClock } from "@jsisques/ddd-kit/infrastructure";
import type { NoteReportAggregate } from "@/contexts/note-reports/domain/aggregates/note-report/note-report.aggregate";
import { NoteReportBuilderFactory } from "@/contexts/note-reports/domain/builders/note-report/note-report-builder.factory";
import { NoteReportCreateCommand } from "./note-report-create.command";
import { NoteReportCreateHandler } from "./note-report-create.handler";

const id = "01890a5d-ac96-774b-bcce-b302099a8057";
const requestedAt = "2026-01-02T03:04:05.000Z";

describe("NoteReportCreateHandler", () => {
  const saved: NoteReportAggregate[] = [];
  const now = new Date("2026-01-02T04:00:00.000Z");
  const countCreatedUntil = vi.fn().mockResolvedValue(7);
  const handler = new NoteReportCreateHandler(
    { countCreatedUntil },
    {
      save: async (report: NoteReportAggregate) => {
        saved.push(report);
      },
      findById: async (wanted) =>
        saved.find((report) => report.id.equals(wanted)) ?? null,
    },
    new NoteReportBuilderFactory(),
    new FixedClock(now),
  );

  beforeEach(() => {
    saved.length = 0;
    vi.clearAllMocks();
  });

  it("saves a report with the notes created up to the request", async () => {
    const result = await handler.execute(
      new NoteReportCreateCommand({ id, requestedAt }),
    );

    expect(result).toEqual({ id });
    expect(countCreatedUntil).toHaveBeenCalledWith(new Date(requestedAt));
    expect(saved.map((report) => report.toPrimitives())).toEqual([
      { id, noteCount: 7, requestedAt, createdAt: now.toISOString() },
    ]);
  });

  it("saves nothing when the report exists", async () => {
    await handler.execute(new NoteReportCreateCommand({ id, requestedAt }));

    await expect(
      handler.execute(new NoteReportCreateCommand({ id, requestedAt })),
    ).resolves.toEqual({ id });
    expect(saved).toHaveLength(1);
    expect(countCreatedUntil).toHaveBeenCalledOnce();
  });

  it("has no command for an invalid id", () => {
    expect(() => new NoteReportCreateCommand({ id: "1", requestedAt })).toThrow(
      InvalidUuidException,
    );
  });
});
