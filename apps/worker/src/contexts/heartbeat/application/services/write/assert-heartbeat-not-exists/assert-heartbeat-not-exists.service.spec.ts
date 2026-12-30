import { describe, expect, it, vi } from "vitest";
import { HeartbeatAlreadyExistsException } from "@/contexts/heartbeat/domain/exceptions/heartbeat-already-exists/heartbeat-already-exists.exception";
import { HeartbeatIdValueObject } from "@/contexts/heartbeat/domain/value-objects/heartbeat-id/heartbeat-id.vo";
import { AssertHeartbeatNotExistsService } from "./assert-heartbeat-not-exists.service";

describe("AssertHeartbeatNotExistsService", () => {
  const id = new HeartbeatIdValueObject("2ed6657d-e927-568b-95e1-2665a8aea6a2");
  const findById = vi.fn();
  const service = new AssertHeartbeatNotExistsService({
    findById,
    save: vi.fn(),
    delete: vi.fn(),
  });

  it("accepts an id with no heartbeat", async () => {
    findById.mockResolvedValue(null);

    await expect(service.execute(id)).resolves.toBeUndefined();
    expect(findById).toHaveBeenCalledWith(id);
  });

  it("rejects the id of a stored heartbeat", async () => {
    findById.mockResolvedValue({ id });

    await expect(service.execute(id)).rejects.toThrow(
      HeartbeatAlreadyExistsException,
    );
  });
});
