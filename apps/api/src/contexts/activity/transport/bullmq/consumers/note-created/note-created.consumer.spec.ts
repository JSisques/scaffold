import { describe, expect, it, vi } from "vitest";
import {
  generateIntegrationEvent,
  type ICommandBus,
} from "@jsisques/ddd-kit/application";
import { ActivityRecordCommand } from "@/contexts/activity/application/commands/activity-record/activity-record.command";
import { ActivityAlreadyExistsException } from "@/contexts/activity/domain/exceptions/activity-already-exists/activity-already-exists.exception";
import { NoteCreatedConsumer } from "./note-created.consumer";

describe("NoteCreatedConsumer", () => {
  const dispatch = vi.fn();
  const consumer = new NoteCreatedConsumer({
    dispatch,
  } as unknown as ICommandBus);
  const occurredAt = new Date("2026-01-02T03:04:05.000Z");
  const event = generateIntegrationEvent({
    name: "note.created",
    occurredAt,
    payload: {
      noteId: "2ed6657d-e927-568b-95e1-2665a8aea6a2",
      title: "title",
      createdAt: occurredAt.toISOString(),
    },
  });

  it("records an activity with the id of the event", async () => {
    await consumer.handle(event);

    expect(dispatch).toHaveBeenCalledOnce();
    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(ActivityRecordCommand);
    expect(command.activityId.value).toBe(event.eventId);
    expect(command.subjectId.value).toBe(event.payload.noteId);
    expect(command.occurredAt.value).toEqual(occurredAt);
  });

  it("is done when the event already has its activity, and fails for the rest", async () => {
    dispatch
      .mockRejectedValueOnce(
        new ActivityAlreadyExistsException({ id: event.eventId }),
      )
      .mockRejectedValueOnce(new Error("boom"));

    await expect(consumer.handle(event)).resolves.toBeUndefined();
    await expect(consumer.handle(event)).rejects.toThrow("boom");
  });
});
