import { describe, expect, it, vi } from "vitest";
import type { EntityManager } from "@mikro-orm/postgresql";
import { NoteEntity } from "@/contexts/note-reports/infrastructure/persistence/mikro-orm/entities/note/note.entity";
import { NoteReadMikroOrmRepository } from "./note-read-mikro-orm.repository";

describe("NoteReadMikroOrmRepository", () => {
  it("counts the notes created up to a date, that one included", async () => {
    const count = vi.fn().mockResolvedValue(4);
    const repository = new NoteReadMikroOrmRepository({
      count,
    } as unknown as EntityManager);
    const until = new Date("2026-01-02T03:04:05.000Z");

    await expect(repository.countCreatedUntil(until)).resolves.toBe(4);
    expect(count).toHaveBeenCalledWith(NoteEntity, {
      createdAt: { $lte: until },
    });
  });
});
