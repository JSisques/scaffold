import { describe, expect, it, vi } from "vitest";
import { ActivityAlreadyExistsException } from "@/contexts/activity/domain/exceptions/activity-already-exists/activity-already-exists.exception";
import { ActivityIdValueObject } from "@/contexts/activity/domain/value-objects/activity-id/activity-id.vo";
import { AssertActivityNotExistsService } from "./assert-activity-not-exists.service";

describe("AssertActivityNotExistsService", () => {
  const id = new ActivityIdValueObject("01890a5d-ac96-774b-bcce-b302099a8057");
  const findById = vi.fn();
  const service = new AssertActivityNotExistsService({
    findById,
    save: vi.fn(),
    delete: vi.fn(),
  });

  it("accepts an id with no activity", async () => {
    findById.mockResolvedValue(null);

    await expect(service.execute(id)).resolves.toBeUndefined();
    expect(findById).toHaveBeenCalledWith(id);
  });

  it("rejects the id of a stored activity", async () => {
    findById.mockResolvedValue({ id });

    await expect(service.execute(id)).rejects.toThrow(
      ActivityAlreadyExistsException,
    );
  });
});
