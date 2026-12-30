import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import type { INoteCreateResult } from "@/contexts/notes/application/commands/note-create/note-create.result";
import type { INoteUpdateResult } from "@/contexts/notes/application/commands/note-update/note-update.result";
import type { NoteUpdatedRestResponseDto } from "@/contexts/notes/transport/rest/dtos/note-updated-rest-response/note-updated-rest.response.dto";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import type { NoteCreatedRestResponseDto } from "@/contexts/notes/transport/rest/dtos/note-created-rest-response/note-created-rest.response.dto";
import type { NotePageRestResponseDto } from "@/contexts/notes/transport/rest/dtos/note-page-rest-response/note-page-rest.response.dto";
import type { NoteRestResponseDto } from "@/contexts/notes/transport/rest/dtos/note-rest-response/note-rest.response.dto";

@Injectable()
export class NoteRestMapper {
  toResponse(note: NoteViewModel): NoteRestResponseDto {
    return {
      id: note.id,
      title: note.title,
      content: note.content,
      createdAt: note.createdAt.toISOString(),
      version: note.version,
    };
  }

  toPageResponse(
    page: PaginatedResult<NoteViewModel>,
  ): NotePageRestResponseDto {
    return {
      items: page.items.map((note) => this.toResponse(note)),
      total: page.total,
      page: page.page,
      pageSize: page.pageSize,
    };
  }

  toCreatedResponse(result: INoteCreateResult): NoteCreatedRestResponseDto {
    return { id: result.id };
  }

  toUpdatedResponse(result: INoteUpdateResult): NoteUpdatedRestResponseDto {
    return { id: result.id };
  }
}
