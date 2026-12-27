import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import type { INoteCounterPort } from "@/contexts/note-reports/application/ports/note-counter/note-counter.port";
import { NoteEntity } from "@/contexts/note-reports/infrastructure/persistence/mikro-orm/entities/note/note.entity";

@Injectable()
export class NoteReadMikroOrmRepository implements INoteCounterPort {
  constructor(private readonly em: EntityManager) {}

  countCreatedUntil(until: Date): Promise<number> {
    return this.em.count(NoteEntity, { createdAt: { $lte: until } });
  }
}
