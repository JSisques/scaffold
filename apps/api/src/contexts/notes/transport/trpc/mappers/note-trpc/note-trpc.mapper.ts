import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import type { INoteCreateResult } from "@/contexts/notes/application/commands/note-create/note-create.result";
import type { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import type { NoteCreatedTrpcResponseDto } from "@/contexts/notes/transport/trpc/dtos/note-created-trpc-response/note-created-trpc.response.dto";
import type { NotePageTrpcResponseDto } from "@/contexts/notes/transport/trpc/dtos/note-page-trpc-response/note-page-trpc.response.dto";
import type { NoteTrpcResponseDto } from "@/contexts/notes/transport/trpc/dtos/note-trpc-response/note-trpc.response.dto";

@Injectable()
export class NoteTrpcMapper {
  toResponse(note: NoteViewModel): NoteTrpcResponseDto {
    return {
      id: note.id,
      title: note.title,
      content: note.content,
      createdAt: note.createdAt.toISOString(),
      version: note.version,
    };
  }

  toEventResponse({
    data,
    aggregateVersion,
  }: NoteCreatedEvent): NoteTrpcResponseDto {
    return {
      id: data.id,
      title: data.title,
      content: data.content,
      createdAt: data.createdAt,
      version: aggregateVersion,
    };
  }

  toPageResponse(
    page: PaginatedResult<NoteViewModel>,
  ): NotePageTrpcResponseDto {
    return {
      items: page.items.map((note) => this.toResponse(note)),
      total: page.total,
      page: page.page,
      pageSize: page.pageSize,
    };
  }

  toCreatedResponse(result: INoteCreateResult): NoteCreatedTrpcResponseDto {
    return { id: result.id };
  }
}
