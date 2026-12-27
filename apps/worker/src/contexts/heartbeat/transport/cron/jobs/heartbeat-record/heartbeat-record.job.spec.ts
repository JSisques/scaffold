import { describe, expect, it, vi } from "vitest";
import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { HeartbeatRecordCommand } from "@/contexts/heartbeat/application/commands/heartbeat-record/heartbeat-record.command";
import { HeartbeatAlreadyExistsException } from "@/contexts/heartbeat/domain/exceptions/heartbeat-already-exists/heartbeat-already-exists.exception";
import { HeartbeatRecordJob } from "./heartbeat-record.job";

describe("HeartbeatRecordJob", () => {
  it("dispatches the command with the id of the run", async () => {
    const id = "2ed6657d-e927-568b-95e1-2665a8aea6a2";
    const dispatch = vi.fn().mockResolvedValue({ id });
    const job = new HeartbeatRecordJob({ dispatch } as unknown as ICommandBus);

    await job.run({ id, data: {} });

    expect(dispatch).toHaveBeenCalledOnce();
    const [command] = dispatch.mock.calls[0]!;
    expect(command).toBeInstanceOf(HeartbeatRecordCommand);
    expect(command.heartbeatId.value).toBe(id);
  });

  it("is done when the run already has its row, and fails for the rest", async () => {
    const id = "2ed6657d-e927-568b-95e1-2665a8aea6a2";
    const dispatch = vi
      .fn()
      .mockRejectedValueOnce(new HeartbeatAlreadyExistsException({ id }))
      .mockRejectedValueOnce(new Error("boom"));
    const job = new HeartbeatRecordJob({ dispatch } as unknown as ICommandBus);

    await expect(job.run({ id, data: {} })).resolves.toBeUndefined();
    await expect(job.run({ id, data: {} })).rejects.toThrow("boom");
  });
});
