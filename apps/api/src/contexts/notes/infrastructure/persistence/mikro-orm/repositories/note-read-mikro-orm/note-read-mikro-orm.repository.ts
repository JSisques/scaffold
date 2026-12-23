import { Criteria, PaginatedResult } from "@jsisques/ddd-kit/domain";
import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import { criteriaToMikroOrm } from "../../../../../../../core/database/criteria-to-mikro-orm";
import type { INoteReadRepository } from "../../../../../domain/repositories/note-read/note-read.repository";
import type { NoteViewModel } from "../../../../../domain/view-models/note/note.view-model";
import { NoteEntity } from "../../entities/note/note.entity";
import { NoteMapper } from "../../mappers/note/note.mapper";

@Injectable()
export class NoteReadMikroOrmRepository implements INoteReadRepository {
  constructor(
    private readonly em: EntityManager,
    private readonly mapper: NoteMapper,
  ) {}

  async findById(id: string): Promise<NoteViewModel | null> {
    const record = await this.em.fork().findOne(NoteEntity, { id });
    return record === null ? null : this.mapper.toViewModel(record);
  }

  async findByCriteria(
    criteria: Criteria,
  ): Promise<PaginatedResult<NoteViewModel>> {
    // Without a last unique key, rows that tie can repeat across pages.
    const { where, options } = criteriaToMikroOrm(
      criteria.addSort({ field: "id", direction: "asc" }),
    );
    const [records, total] = await this.em
      .fork()
      .findAndCount(NoteEntity, where as object, options as object);
    return new PaginatedResult(
      records.map((record) => this.mapper.toViewModel(record)),
      total,
      criteria.pagination?.page ?? 1,
      criteria.pagination?.pageSize ?? records.length,
    );
  }
}
