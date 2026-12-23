import type { IEventBus } from "@jsisques/ddd-kit/application";
import {
  AggregateRoot,
  VersionConflictException,
} from "@jsisques/ddd-kit/domain";
import { UniqueConstraintViolationException } from "@mikro-orm/core";
import { EntityManager } from "@mikro-orm/postgresql";
import { Inject, Injectable } from "@nestjs/common";
import { EVENT_BUS } from "../../../../../../../core/buses/event-bus.constants";
import type { Note } from "../../../../../domain/aggregates/note/note.aggregate";
import type { INoteWriteRepository } from "../../../../../domain/repositories/note-write/note-write.repository";
import type { NoteId } from "../../../../../domain/value-objects/note-id/note-id.vo";
import { NoteEntity } from "../../entities/note/note.entity";
import { NoteMapper } from "../../mappers/note/note.mapper";

@Injectable()
export class NoteWriteMikroOrmRepository implements INoteWriteRepository {
  constructor(
    private readonly em: EntityManager,
    private readonly mapper: NoteMapper,
    @Inject(EVENT_BUS) private readonly eventBus: IEventBus,
  ) {}

  async findById(id: NoteId): Promise<Note | null> {
    const record = await this.em.fork().findOne(NoteEntity, { id: id.value });
    return record === null ? null : this.mapper.toDomain(record);
  }

  /**
   * Stores the note only at the version it was loaded at (0: not stored yet),
   * in one statement, so the database decides who wins a race.
   */
  async save(note: Note): Promise<void> {
    const em = this.em.fork();
    const next = {
      ...this.mapper.toPersistence(note),
      version: note.version + 1,
    };
    if (!(await this.write(em, next, note.version))) {
      const stored = await em.findOne(NoteEntity, { id: next.id });
      throw new VersionConflictException(
        next.id,
        stored?.version ?? 0,
        note.version,
      );
    }
    AggregateRoot.restoreVersion(note, next.version);
    const events = note.peekDomainEvents();
    await this.eventBus.publish(events);
    note.clearDomainEvents(events.length);
  }

  private async write(
    em: EntityManager,
    next: ReturnType<NoteMapper["toPersistence"]>,
    version: number,
  ): Promise<boolean> {
    if (version > 0) {
      const where = { id: next.id, version };
      return (await em.nativeUpdate(NoteEntity, where, next)) > 0;
    }
    try {
      await em.insert(NoteEntity, next);
      return true;
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        return false;
      }
      throw error;
    }
  }
}
