import { MikroOrmReadRepository } from "@jsisques/nestjs-kit/mikro-orm";
import type { InferEntity } from "@mikro-orm/core";
import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import type { INoteReadRepository } from "../../../../../domain/repositories/note-read/note-read.repository";
import type { NoteViewModel } from "../../../../../domain/view-models/note/note.view-model";
import { NoteEntity } from "../../entities/note/note.entity";
import { NoteMapper } from "../../mappers/note/note.mapper";

@Injectable()
export class NoteReadMikroOrmRepository
  extends MikroOrmReadRepository<
    string,
    InferEntity<typeof NoteEntity>,
    NoteViewModel
  >
  implements INoteReadRepository
{
  constructor(em: EntityManager, mapper: NoteMapper) {
    super({
      em,
      entity: NoteEntity,
      toView: (record) => mapper.toViewModel(record),
    });
  }
}
